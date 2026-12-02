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
  assert.match(runtime.completionIssue(agent), /latest modifications/);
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
