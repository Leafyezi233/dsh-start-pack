import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createPolicyAudit } from '../lib/audit.js';
import { sensitiveShellCommand } from '../lib/guardrails.js';
import { createRuntime } from '../lib/runtime.js';
import { readOnlyShell, verificationCommand } from '../lib/shell-checks.js';

async function setup(t, preset) {
  const cwd = await mkdtemp(join(tmpdir(), 'powerpack-review-'));
  const runtime = createRuntime({ get: () => undefined }, { features: { crossSession: false } });
  const agent = {
    session: { id: 'root', header: { cwd, agentPreset: preset }, events: [] },
    ctx: { get: () => undefined },
  };
  runtime.created(agent);
  t.after(async () => {
    runtime.dispose();
    await rm(cwd, { recursive: true, force: true });
  });
  return { cwd, runtime, agent };
}

test('plain inspections preserve revision-bound verification and shell mutations invalidate it', async t => {
  const { runtime, agent } = await setup(t, 'pp-self-audit');
  const exec = (command, callId = command) => ({ agent, name: 'bash', arguments: { command }, callId });
  runtime.beforeTool({ agent, name: 'edit', arguments: { file_path: 'feature.js' } });
  const verify = exec('pnpm test -- parser');
  runtime.beforeTool(verify);
  runtime.toolResult(verify, { value: { exitCode: 0 } });
  for (const command of ['git status --short', 'git diff', 'git log --oneline', 'ls', "rg '\\.env' lib/"]) {
    runtime.beforeTool(exec(command));
    assert.equal(runtime.completionIssue(agent), null, command);
  }
  runtime.beforeTool(exec('printf changed > feature.js'));
  assert.match(runtime.completionIssue(agent), /unverified revision \(dirty: feature\.js, <shell changes>; unverified tasks: none\)/);
});

test('a scoped coder validates with the native read-only shell without granting broader write access', async t => {
  const { cwd, runtime, agent } = await setup(t, 'pp-swarm-lite');
  let request;
  let called = 0;
  const services = {
    sandboxPolicy: { resolve: ({ mode }) => ({ mode, workspaceRoot: cwd, additionalWritableRoots: ['/other'] }) },
    shell: {
      sandboxMode: 'workspace-write',
      resolve(value) { request = value; return value; },
      async execute(value) {
        assert.equal(value, request);
        called++;
        return { result: async () => ({ exitCode: 0, stdout: { text: 'pass' } }) };
      },
    },
  };
  await runtime.board(agent, { action: 'plan', tasks: [{ id: 'writer', role: 'coder', writeScopes: ['src'] }] });
  await runtime.board(agent, { action: 'assign', taskId: 'writer' });
  const reservation = runtime.reserveSpawn({ agent, name: 'subagent_coder', arguments: { description: '[pp-task:writer] implement' } });
  const child = {
    session: { id: 'child', header: { cwd, agentPreset: 'pp-build', parentSession: agent.session.id } },
    ctx: { get: key => services[key] },
  };
  runtime.created(child, reservation);
  const command = 'node --test test/file.test.mjs';
  assert.match(runtime.guard({ agent, name: 'bash', arguments: { command: 'git status' } }), /overlap/);
  agent.ctx.get = key => key === 'sandboxPolicy' ? { resolve: () => ({ mode: 'read-only' }) }
    : key === 'shell' ? services.shell : undefined;
  assert.equal(runtime.guard({ agent, name: 'bash', arguments: { command: 'git status' } }), undefined);
  assert.match(runtime.guard({ agent: child, name: 'bash', arguments: { command } }), /scope/);
  const result = await runtime.board(child, { action: 'verify', command }, new AbortController().signal);
  assert.equal(result.ok, true);
  assert.equal(request.workdir, cwd);
  assert.equal(request.sandboxPolicy.mode, 'read-only');
  assert.deepEqual(request.sandboxPolicy.additionalWritableRoots, []);
  assert.equal(runtime.swarm.canWrite(child.session.id, 'other.js'), false);
  await assert.rejects(runtime.board(child, { action: 'verify', command: command + ' > output' }), /supported/);
  await assert.rejects(runtime.board(agent, { action: 'verify', command }), /active writer lease/);
  delete services.shell.sandboxMode;
  await assert.rejects(runtime.board(child, { action: 'verify', command }), /sandboxed shell unavailable/);
  assert.equal(called, 1);
});

test('shell classification separates search patterns, real paths and redirections', () => {
  assert.equal(sensitiveShellCommand("rg '\\.env' lib/"), false);
  assert.equal(sensitiveShellCommand("grep '.git' src/"), false);
  assert.equal(sensitiveShellCommand("rg 'foo' .env"), true);
  assert.equal(sensitiveShellCommand("grep '.git' src/ > .env"), true);
  assert.equal(readOnlyShell('git diff --output=out.patch'), false);
  for (const command of ['pnpm test -- parser', 'yarn vitest run', 'vitest run', 'jest --runInBand',
    'node --test "test/file name.test.mjs"', 'tsc -p tsconfig.json --noEmit']) {
    assert.equal(verificationCommand(command), true, command);
  }
  assert.equal(verificationCommand('node --test && echo changed'), false);
});

test('one categorized policy denial is recorded per session and native call', () => {
  const audit = createPolicyAudit();
  audit.record('session', 'scope_conflict', 'edit', 'call');
  audit.record('session', 'scope_conflict', 'write', 'call');
  audit.record('another', 'scope_conflict', 'edit', 'call');
  audit.record('session', 'protected_path', 'edit', 'call');
  const snapshot = audit.snapshot();
  assert.equal(snapshot.counts.scope_conflict, 2);
  assert.equal(snapshot.counts.protected_path, 1);
  assert.ok(snapshot.recent.every(event => !Object.hasOwn(event, 'key') && !Object.hasOwn(event, 'sessionId')));
});

test('guard denials identify revision, exact scopes, and pending leases', async t => {
  const { cwd, runtime, agent } = await setup(t, 'pp-swarm-full');
  const spawn = (description, prompt) => ({ agent, name: 'subagent_coder', arguments: { description, prompt } });
  const files = ['a.js', 'b.js', 'c.js', 'd.js', 'e.js', 'f.js'];
  for (const file_path of files) runtime.beforeTool({ agent, name: 'edit', arguments: { file_path } });
  await runtime.board(agent, { action: 'plan', tasks: [
    { id: 'west', role: 'coder', writeScopes: ['src/west', 'test/west'] },
    { id: 'east', role: 'coder', writeScopes: ['src/east'] },
    { id: 'scout', role: 'scout' },
  ] });
  assert.equal(runtime.guard(spawn('no tag')), 'powerpack: assign a pending coder task first: [west, east]');
  assert.equal(runtime.guard({ agent, name: 'goal_complete' }),
    'powerpack: unverified revision (dirty: a.js, b.js, c.js, d.js, e.js; unverified tasks: west, east, scout)');

  const assign = taskId => runtime.board(agent, { action: 'assign', taskId });
  const west = await assign('west');
  assert.equal(west.spawnPrefix, '[pp-task:west]');
  assert.equal((await assign('east')).spawnPrefix, '[pp-task:east]');
  assert.equal(runtime.guard(spawn('', 'message\n[pp-task:west]')),
    'powerpack: unbound lease ready for coder: [west, east]; include [pp-task:<id>]');
  assert.throws(() => runtime.reserveSpawn(spawn('[pp-task:west] [pp-task:east]')), /ambiguous/);
  assert.throws(() => runtime.reserveSpawn(spawn('', '\n\n[pp-task:west] [pp-task:east]')), /ambiguous/);
  const reservation = runtime.reserveSpawn(spawn('Implement [pp-task:west] with care [pp-task:west]', '[pp-task:east]'));
  assert.throws(() => runtime.reserveSpawn(spawn('', '[pp-task:west]')), /lease unavailable/);
  const other = runtime.reserveSpawn(spawn('Implement east', '\r\n  First [pp-task:east]\n[pp-task:west]'));
  assert.notEqual(other.leaseId, reservation.leaseId);

  const child = {
    session: { id: 'writer', header: { cwd, agentPreset: 'pp-build', parentSession: agent.session.id } },
    ctx: agent.ctx,
  };
  runtime.created(child, reservation);
  const write = file_path => runtime.guard({ agent: child, name: 'write', arguments: { file_path } });
  assert.equal(write('src/east/file.js'), `powerpack: scoped write requires absolute path (got: src/east/file.js; cwd: ${cwd})`);
  assert.equal(write(join(cwd, 'src/east/file.js')),
    'powerpack: write outside lease "west" (target: src/east/file.js; allowed: src/west, test/west)');
  assert.equal(write(join(cwd, 'test/west/file.js')), undefined);
  assert.equal(runtime.guard({ agent: child, name: 'bash', arguments: { command: 'some command' } }),
    'powerpack: direct shell disabled in scoped lease; use swarm_board(action="verify") for read-only verification');
});

for (const preset of ['pp-self-audit', 'pp-swarm-full']) {
  test(`${preset} verifier uses the pinned sandbox, forwards abort, and reports separately`, async t => {
    const { cwd, runtime, agent } = await setup(t, preset);
    const swarm = preset === 'pp-swarm-full';
    const parent = agent.session.id;
    const spawn = (name, taskId) => runtime.reserveSpawn({
      agent, name, arguments: { description: `[pp-task:${taskId}]` },
    });
    const child = (id, agentPreset, ctx) => ({
      session: { id, header: { cwd, agentPreset, parentSession: parent } }, ctx,
    });
    if (swarm) {
      await runtime.board(agent, { action: 'plan', tasks: [
        { id: 'writer', role: 'coder', writeScopes: ['src'] },
        { id: 'qualify', role: 'verifier', dependsOn: ['writer'] },
      ] });
      await runtime.board(agent, { action: 'assign', taskId: 'writer' });
      const writer = child('writer', 'pp-build', agent.ctx);
      runtime.created(writer, spawn('subagent_coder', 'writer'));
      runtime.beforeTool({ agent: writer, name: 'write', arguments: { file_path: join(cwd, 'src/test.js') } });
      await runtime.board(writer, { action: 'report', taskId: 'writer' });
      runtime.ended('writer', 'completed');
      await runtime.board(agent, { action: 'assign', taskId: 'qualify' });
    } else {
      runtime.beforeTool({ agent, name: 'edit', arguments: { file_path: 'src/test.js' } });
    }
    let mode = 'read-only';
    const signal = new AbortController().signal;
    const verifier = child('qualify', 'pp-review', {
      get: key => ({
        sandboxPolicy: { resolve: options => ({ mode: options.mode ?? mode, additionalWritableRoots: ['/other'] }) },
        shell: {
          sandboxMode: 'read-only',
          resolve: request => request,
          execute: request => {
            assert.equal(request.signal, signal);
            assert.equal(request.workdir, cwd);
            assert.deepEqual(request.sandboxPolicy, { mode: 'read-only', additionalWritableRoots: [] });
            return { result: () => ({ exitCode: 0, stdout: { text: 'passed' }, stderr: '' }) };
          },
        },
      }[key]),
    });
    runtime.created(verifier, spawn('subagent_verifier', 'qualify'));
    const snapshot = () => ({ swarm: runtime.swarm.snapshotFor(parent), verification: runtime.statusFor(agent).verification });
    const before = snapshot();
    const verify = { action: 'verify', command: 'node --test' };
    assert.deepEqual(await runtime.board(verifier, verify, signal),
      { exitCode: 0, ok: true, stdout: 'passed', stderr: '' });
    assert.deepEqual(snapshot(), before);
    mode = 'workspace-write';
    await assert.rejects(runtime.board(verifier, verify, signal), /Verifier must remain read-only/);
    mode = 'read-only';
    await runtime.board(verifier, { action: 'report', taskId: swarm ? 'writer' : 'parent-verification', result: 'passed' });
    assert.match(runtime.completionIssue(agent), /unverified revision/);
    runtime.ended('qualify', 'completed');
    assert.equal(runtime.completionIssue(agent), null);
  });
}
