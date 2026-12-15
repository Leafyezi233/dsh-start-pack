import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { access, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// The Windows DSH sandbox can run Node but denies the test runner's second
// process. Keep the same test files and sandbox; run the assertions in-process.
const testCommand = file => process.platform === 'win32'
  ? 'node --test --test-isolation=none "' + file + '"'
  : 'node --test ' + file;

function* toolCalls(calls) {
  for (const [index, [name, args]] of calls.entries()) {
    const id = randomUUID();
    const argumentText = JSON.stringify(args);
    yield { type: 'block-start', index, blockType: 'tool-call' };
    yield { type: 'tool-call-delta', index, id, name, argumentsDelta: argumentText };
    yield { type: 'block-end', index, block: { type: 'tool-call', id, name, arguments: argumentText } };
  }
  yield { type: 'finish', reason: { kind: 'tool-calls' } };
}

function* textReply(text) {
  yield { type: 'block-start', index: 0, blockType: 'text' };
  yield { type: 'text-delta', index: 0, text };
  yield { type: 'block-end', index: 0, block: { type: 'text', text } };
  yield { type: 'finish', reason: { kind: 'stop' } };
}

async function nativeTransport(root, fromHost) {
  const legacy = typeof root.tools.presentAs === 'function';
  const scoped = typeof root.tools.setExecutor === 'function';
  const native = legacy ? undefined : await fromHost(scoped ? '@deepseek-ai/dsh-tool-executor-native' : '@deepseek-ai/dsh-tool-registry-native');
  const mounted = new WeakSet();
  const { assembleContextFor } = await fromHost('@deepseek-ai/dsh-agent');
  const ptc = async (tools, agent) => scoped
    ? (await agent.ctx.systemPrompt.assemble(assembleContextFor(agent, AbortSignal.timeout(5000)))).tools.some(({ name }) => name === 'run_code')
    : legacy ? tools.modeFor(agent) === 'ptc' : tools.getAll(agent).some(({ name }) => name === 'run_code');
  return {
    legacy, ptc,
    use: (tools, agent) => {
      if (legacy) {
        if (tools.modeFor(agent) !== 'native') tools.presentAs('native');
      } else if (scoped) {
        if (mounted.has(agent)) return;
        mounted.add(agent);
        agent.ctx.effect(() => agent.ctx.get('tools').setExecutor(new native.NativeToolExecutor(agent.ctx)), 'fixture native executor');
      } else if (tools.getAll(agent).some(({ name }) => name === 'run_code')) {
        tools.setRoot(new native.NativeToolRegistry());
      }
    },
  };
}

export async function verifyDelegation(root, fromHost, cwd) {
  const { createUserMessage, LlmAdapter } = await fromHost('@deepseek-ai/dsh-llm');
  const { legacy: usePresentation, use: useNative } = await nativeTransport(root, fromHost);
  const observations = [];
  const settled = new Map();
  const childrenDone = Promise.withResolvers();
  const calls = [];
  const parentId = randomUUID();
  const provider = `powerpack-fixture-${parentId}`;
  const fixturePath = join(cwd, 'delegated.test.cjs');
  const workerFile = join(cwd, 'worker.txt');
  const projectInstruction = 'Powerpack integration fixture: retain the verified project baseline.';
  await writeFile(join(cwd, 'MEMORY.md'), projectInstruction + '\n');
  await writeFile(fixturePath, "require('node:test')('delegated test fixture', () => require('node:assert/strict').equal(2 * 3, 6));\n");

  class Fixture extends LlmAdapter {
    async *stream(options) {
      const lastUserMessage = options.messages.findLast(message => message.role === 'user'
        && message.content.some(block => block.type === 'text' && /^pp-fixture:\w+$/.test(block.text)));
      const scenario = lastUserMessage?.content.find(block => block.type === 'text'
        && /^pp-fixture:\w+$/.test(block.text))?.text;
      const results = options.messages.filter(message => message.role === 'tool');
      const instructionLoaded = options.messages.some(message => message.content.some(
        block => block.type === 'text' && block.text.includes(projectInstruction),
      ));
      calls.push({ scenario, results, instructionLoaded });
      if (scenario === 'pp-fixture:parent' && results.length === 0) {
        yield* toolCalls([
          ['subagent_explore', {
            description: 'Read only analysis probe', prompt: 'pp-fixture:explore',
            ...(usePresentation && { run_in_background: false }),
          }],
          ['subagent_worker', {
            description: 'Writable child test probe', prompt: 'pp-fixture:worker',
            ...(usePresentation && { run_in_background: false }),
          }],
        ]);
      } else if (scenario === 'pp-fixture:worker' && results.length === 0) {
        yield* toolCalls([['write', { file_path: workerFile, content: 'workspace-write works' }]]);
      } else if (scenario === 'pp-fixture:worker' && results.length === 1) {
        const shell = process.platform === 'win32' ? 'pwsh' : 'bash';
        yield* toolCalls([[shell, {
          command: testCommand('delegated.test.cjs'),
          description: 'Run delegated test fixture',
          workdir: cwd,
        }]]);
      } else {
        yield* textReply('Powerpack fixture done');
      }
    }
  }

  const unregister = root.llm.registerAdapter([provider], new Fixture());
  const unlistenCreated = root.on('agent/created', ({ agent }) => {
    if (agent.session.header.parentSession !== parentId) return;
    // Select native tool transport in this standalone smoke. Shell authorization,
    // filesystem guards, delegation, and the child sandbox stay on the real runtime.
    useNative(agent.ctx.tools, agent);
    observations.push({
      id: agent.session.id,
      mode: root.sandboxPolicy.resolve({ session: agent.session }).mode,
      approval: root.approval.effectivePolicy(agent.session),
      tools: new Set((agent.ctx.tools.schemas?.(agent) ?? agent.ctx.tools.getAll(agent)).map(({ name }) => name)),
    });
  }, { global: true });
  const unlistenSettled = root.on('subagent/end', info => {
    if (!observations.some(child => child.id === info.id)) return;
    settled.set(info.id, info.stopReason);
    if (settled.size === 2) childrenDone.resolve();
  }, { global: true });
  let handle;
  try {
    handle = await root.agents.create({
      sessionId: parentId,
      agentOptions: { provider, model: 'fixture' },
      meta: { cwd, agentPreset: 'pp-delegate' },
      setup: context => root.agentPresets.mount(context, 'pp-delegate').then(() => undefined),
    });
    useNative(handle.agent.ctx.tools, handle.agent);
    root.permissionPresets.set(handle.agent.session, 'workspace-write');
    handle.agent.followup(createUserMessage({
      content: [{ type: 'text', text: 'pp-fixture:parent' }],
      source: { kind: 'user' },
    }));
    let timeout;
    try {
      await Promise.race([
        Promise.all([handle.agent.whenIdle(), childrenDone.promise]),
        new Promise((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('Timed out awaiting delegation fixture')), 20000);
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }

    const parent = calls.findLast(call => call.scenario === 'pp-fixture:parent');
    assert.ok(parent?.instructionLoaded, 'Native agent instructions did not load project MEMORY.md');
    assert.equal(parent?.results.length, 2, 'Parent did not receive both native delegation results');
    for (const result of parent.results) assert.equal(result.isError, false, JSON.stringify(result.content));
    assert.equal(observations.length, 2);
    assert.deepEqual([...settled.values()], ['completed', 'completed']);
    const explore = observations.find(child => child.mode === 'read-only');
    const worker = observations.find(child => child.mode === 'workspace-write');
    assert.ok(explore?.tools.has('read'), 'Explore missing its native read-only sandbox or read tool');
    assert.ok(!explore.tools.has('edit'), 'Explore exposes native edit');
    assert.ok(worker?.tools.has('edit'), 'Worker missing its native workspace-write sandbox or edit tool');
    for (const name of ['create_goal', 'ask_user_question', 'subagent_worker', 'subagent_ops', 'list_agents']) {
      assert.ok(!worker.tools.has(name), `Delegated worker exposes ${name}`);
    }
    assert.ok(observations.every(child => child.approval === 'never'));
    assert.ok(calls.some(call => call.scenario === 'pp-fixture:explore'),
      `Explore model route did not run: ${JSON.stringify({ scenarios: calls.map(call => call.scenario), results: parent.results.map(result => result.content) })}`);
    const workerResults = calls.findLast(call => call.scenario === 'pp-fixture:worker')?.results;
    assert.equal(workerResults?.length, 2, 'Worker did not receive its write and shell results');
    assert.equal(workerResults[0].isError, false, JSON.stringify(workerResults[0].content));
    assert.equal(await readFile(workerFile, 'utf8'), 'workspace-write works');
    const shellResult = workerResults[1];
    const shellText = JSON.stringify(shellResult.content);
    if (shellResult.isError) {
      assert.match(shellText, /no sandbox backend is usable on this host/);
      return { shell: 'unavailable' };
    }
    assert.match(shellText, /delegated test fixture/);
    assert.match(shellText, /(?:#|ℹ) fail 0\b/);
    return { shell: 'passed' };
  } finally {
    try {
      await handle?.dispose();
    } finally {
      unlistenCreated();
      unlistenSettled();
      unregister();
    }
  }
}

function assertVerifierShell(result) {
  assert.ok(result, 'The verifier did not call swarm_board.verify');
  const diagnostic = JSON.stringify(result.content);
  if (!result.isError && result.value?.ok) {
    assert.equal(result.value.exitCode, 0);
    assert.match(result.value.stdout, /read-only verification fixture/);
    return 'passed';
  }
  assert.match(diagnostic, /no sandbox backend is usable on this host|bwrap:.*(?:permitted|namespace)/i);
  return 'unavailable';
}

const verifyCommand = testCommand('verifier.test.cjs');
const verifierSource = "require('node:test')('read-only verification fixture', () => require('node:assert/strict').equal(2 * 3, 6));\n";

const tempVerifyCommand = testCommand('verifier-temp.test.cjs');
const tempVerifierSource = `
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
require('node:test')('scoped verifier temp root is disposable and the workspace stays read-only', () => {
  let workspaceError;
  try { writeFileSync('must-remain-absent.tmp', 'fixture', { flag: 'wx' }); }
  catch (error) { workspaceError = error; }
  assert.match(workspaceError?.code ?? '', /^(EROFS|EACCES|EPERM)$/);
  const dir = process.env.TMPDIR;
  assert.ok(dir, 'native shell did not receive TMPDIR');
  try { writeFileSync(join(dir, 'fixture.cache'), 'ok', { flag: 'wx' }); }
  catch (error) { console.log('POWERPACK_VERIFY_TMP_DENIED', error.code); throw error; }
  console.log('POWERPACK_VERIFY_TMP_USED ' + Buffer.from(dir).toString('base64url'));
});
`;
async function assertTempVerification(result, workspace) {
  assert.ok(result, 'The verifier did not try useTempDir');
  await assert.rejects(access(join(workspace, 'must-remain-absent.tmp')), { code: 'ENOENT' });
  const base = join(process.env.DSH_HOME, 'powerpack', 'verify-tmp');
  const leftovers = await readdir(base).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return [];
  });
  assert.deepEqual(leftovers, [], 'scoped verification did not remove its temporary directory');
  if (result.value?.ok && !result.isError) {
    const match = /POWERPACK_VERIFY_TMP_USED ([A-Za-z0-9_-]+)/.exec(result.value.stdout);
    assert.ok(match, 'actual native subprocess did not confirm its temp write');
    const dir = Buffer.from(match[1], 'base64url').toString('utf8');
    assert.equal(dirname(dir), await realpath(base));
    await assert.rejects(access(dir), { code: 'ENOENT' });
    assert.ok(!Object.hasOwn(result.value, 'hint'));
    return 'passed';
  }
  if (result.isError) {
    assert.match(JSON.stringify(result.content), /no sandbox backend is usable on this host|bwrap:.*(?:permitted|namespace)/i);
    return 'unavailable';
  }
  assert.match(result.value?.stdout ?? '', /POWERPACK_VERIFY_TMP_DENIED (?:EROFS|EACCES|EPERM)/);
  assert.match(result.value?.hint ?? '', /Stop retrying here.*after writer leases close/);
  return 'host kept temporary paths read-only';
}

export async function verifySwarm(root, fromHost, cwd) {
  const { LlmAdapter } = await fromHost('@deepseek-ai/dsh-llm');
  const { legacy, use: useNative, ptc } = await nativeTransport(root, fromHost);
  const runtime = root.get('ppRuntime');
  const parentId = randomUUID();
  const provider = `powerpack-swarm-${parentId}`;
  const workspace = join(cwd, 'swarm');
  const first = join(workspace, 'first.txt');
  const second = join(workspace, 'second.txt');
  const artifact = { first: 'first fixture output', second: 'second fixture output' };
  const artifactKey = 'scout-contract';
  const children = new Map(), coderUsePtc = [];
  const childIds = new Map();
  const resultsByTask = new Map();
  const settled = new Map();
  const verifierReported = Promise.withResolvers();
  const releaseVerifier = Promise.withResolvers();
  const taskIds = ['scout', 'first', 'second', 'verify'];
  const end = new Map(taskIds.map(id => [id, Promise.withResolvers()]));
  const board = (action, args = {}) => ['swarm_board', { action, ...args }];
  const read = file_path => ['read', { file_path }];
  const write = (file_path, content) => ['write', { file_path, content }];
  const getArtifact = board('artifact_get', { key: artifactKey });
  const report = (taskId, result) => board('report', { taskId, result });
  const transcript = json => JSON.stringify(json);
  const hasText = (result, text) => transcript(result?.content ?? []).includes(text);

  await mkdir(workspace);
  await writeFile(join(workspace, 'verifier.test.cjs'), verifierSource);
  await writeFile(join(workspace, 'verifier-temp.test.cjs'), tempVerifierSource);

  class SwarmFixture extends LlmAdapter {
    async *stream(options) {
      const marker = options.messages.flatMap(message => message.role === 'user' ? message.content : [])
        .findLast(block => block.type === 'text' && /^pp-swarm-fixture:\w+$/.test(block.text));
      const task = marker?.text.split(':')[1];
      const results = options.messages.filter(message => message.role === 'tool');
      if (task === 'scout' && results.length === 0) {
        yield* toolCalls([board('artifact_put', { key: artifactKey, value: artifact })]);
        return;
      }
      if (task === 'first' || task === 'second') {
        if (results.length === 0) {
          yield* toolCalls([getArtifact]);
          return;
        }
        if (hasText(results[0], artifact[task]) && !results[0].isError) {
          if (task === 'first' && results.length === 1) {
            yield* toolCalls([write(second, 'outside first lease')]);
            return;
          }
          if ((task === 'first' && results.length === 2 && results[1].isError) ||
              (task === 'second' && results.length === 1)) {
            yield* toolCalls([write(task === 'first' ? first : second, artifact[task])]);
            return;
          }
        }
      }
      if (task === 'verify') {
        if (results.length === 0) {
          yield* toolCalls([board('verify', { command: verifyCommand })]);
          return;
        }
        if (results.length === 1) {
          yield* toolCalls([board('verify', { command: tempVerifyCommand, useTempDir: true })]);
          return;
        }
        if (results.length === 2) {
          yield* toolCalls([read(first), read(second)]);
          return;
        }
        if (results.length === 4 && results.slice(2).every(result => !result.isError) &&
            hasText(results[2], artifact.first) && hasText(results[3], artifact.second)) {
          yield* toolCalls([report('first', 'passed'), report('second', 'passed')]);
          return;
        }
      }
      if (task === 'verify' && results.length === 6) {
        verifierReported.resolve();
        await releaseVerifier.promise;
      }
      yield* textReply('Swarm fixture step complete');
    }
  }

  const unregister = root.llm.registerAdapter([provider], new SwarmFixture());
  const unlistenCreated = root.on('agent/created', ({ agent }) => {
    if (agent.session.header.parentSession !== parentId) return;
    const childId = agent.session.id;
    const taskId = runtime.swarm.member(childId)?.taskId;
    assert.ok(taskId && end.has(taskId), 'native child was created without its task lease');
    if (taskId === 'first' || taskId === 'second') {
      coderUsePtc.push(ptc(agent.ctx.tools, agent).catch(error => error));
    } else {
      useNative(agent.ctx.tools, agent);
    }
    assert.ok(!children.has(taskId), `duplicate child for ${taskId}`);
    children.set(taskId, {
      sandbox: root.sandboxPolicy.resolve({ session: agent.session }).mode,
      approval: root.approval.effectivePolicy(agent.session),
    });
    childIds.set(childId, taskId);
    resultsByTask.set(taskId, []);
  }, { global: true });

  const unlistenResult = root.on('tools/result', (exec, result) => {
    const taskId = childIds.get(exec.agent?.session.id);
    if (taskId) resultsByTask.get(taskId).push({ name: exec.name, args: exec.arguments, result });
  }, { global: true });

  const unlistenEnd = root.on('subagent/end', info => {
    const taskId = childIds.get(info.id);
    if (!taskId) return;
    settled.set(taskId, info.stopReason);
    end.get(taskId).resolve();
  }, { global: true });

  let handle;
  try {
    handle = await root.agents.create({
      sessionId: parentId,
      agentOptions: { provider, model: 'fixture' },
      meta: { cwd: workspace, agentPreset: 'pp-swarm-full' },
      setup: context => root.agentPresets.mount(context, 'pp-swarm-full').then(() => undefined),
    });
    const { agent } = handle;
    const tools = agent.ctx.tools;
    root.permissionPresets.set(agent.session, 'workspace-write');

    async function call([name, args]) {
      const id = randomUUID();
      const signal = AbortSignal.timeout(8000);
      return legacy
        ? tools.execute({ name, arguments: args, callId: id, signal, agent })
        : (await tools.execute({
          calls: [{ type: 'tool-call', name, arguments: JSON.stringify(args), id }],
          signal,
          agent,
        })).results[0].result;
    }

    async function run(callSpec) {
      const result = await call(callSpec);
      assert.equal(result.isError, false, `${callSpec[0]} ${transcript(callSpec[1])}: ${transcript(result.content)}`);
      return result.value;
    }

    async function waitFor(taskId) {
      let timer;
      try {
        await Promise.race([
          end.get(taskId).promise,
          new Promise((_resolve, reject) => {
            timer = setTimeout(() => reject(new Error(`Native child ${taskId} did not finish`)), 8000);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
      assert.equal(settled.get(taskId), 'completed', transcript(resultsByTask.get(taskId)));
    }

    const assign = taskId => run(board('assign', { taskId }));
    const spawn = (taskId, role) => run([`subagent_${role}`, {
      description: `Fixture ${role} [pp-task:${taskId}]`,
      prompt: `pp-swarm-fixture:${taskId}`,
      ...(legacy && { run_in_background: false }),
    }]);

    const planning = { action: 'plan', tasks: [
      { id: 'scout', role: 'scout' },
      { id: 'first', role: 'coder', dependsOn: ['scout'], writeScopes: [first] },
      { id: 'second', role: 'coder', dependsOn: ['scout'], writeScopes: [second] },
      { id: 'verify', role: 'verifier', dependsOn: ['first', 'second'] },
    ] };
    assert.ok(await ptc(tools, agent));
    // Set up the board through its native-host runtime since the cloud has no PTC subprocess sandbox.
    const endPlanningProgram = runtime.beginProgram(agent);
    await runtime.board(agent, planning);
    await assert.rejects(runtime.board(agent, { action: 'assign', taskId: 'first' }), /dependencies not complete/);
    assert.match(runtime.guard({ agent, name: 'subagent_coder', arguments: { description: '[pp-task:first]' } }),
      /finish the current run_code call/);
    endPlanningProgram();
    assert.ok(!await ptc(tools, agent));

    await assign('scout');
    await spawn('scout', 'scout');
    await waitFor('scout');
    assert.deepEqual(await run(getArtifact), artifact);

    const endAssignmentProgram = runtime.beginProgram(agent);
    try {
      assert.equal((await assign('first')).spawnPrefix, '[pp-task:first]');
      await assign('second');
      assert.throws(() => runtime.reserveSpawn({ agent, name: 'subagent_coder', arguments: { description: '[pp-task:first]' } }),
        /finish the current run_code call/);
    } finally { endAssignmentProgram(); }
    const assigned = await run(board('status'));
    assert.deepEqual(assigned.leases.map(lease => lease.taskId).sort(), ['first', 'second']);
    assert.deepEqual(assigned.leases.map(lease => lease.writeScopes[0]).sort(), ['first.txt', 'second.txt']);

    await Promise.all([spawn('first', 'coder'), spawn('second', 'coder')]);
    await Promise.all([waitFor('first'), waitFor('second')]);
    assert.deepEqual(await Promise.all(coderUsePtc), [false, false], 'both coder sessions use native transport');
    const attempt = resultsByTask.get('first').find(({ name, args }) => name === 'write' && args.file_path === second);
    assert.equal(attempt?.result.isError, true, 'the first coder wrote outside its lease');
    assert.match(transcript(attempt.result.content), /write outside lease.*first.*allowed: first\.txt/);
    assert.equal(await readFile(first, 'utf8'), artifact.first);
    assert.equal(await readFile(second, 'utf8'), artifact.second);

    const premature = await call(board('finalize'));
    assert.equal(premature.isError, true, 'the board finalized without an independent verifier');
    await assign('verify');
    const verifier = spawn('verify', 'verifier');
    // Claim and runtime reports must be present while the child's next model reply is held.
    let barrierTimer;
    try {
      await Promise.race([
        verifierReported.promise,
        verifier.then(() => verifierReported.promise),
        new Promise((_, reject) => {
          barrierTimer = setTimeout(() => reject(new Error('Verifier did not report both outcomes')), 7000);
        }),
      ]);
      const pending = await run(board('status'));
      assert.equal(pending.leases.length, 1);
      assert.equal(pending.leases[0].taskId, 'verify');
      assert.ok(pending.tasks.filter(task => task.role === 'coder').every(task => task.verified === false));
      const rejected = await call(board('finalize'));
      assert.equal(rejected.isError, true);
      assert.match(transcript(rejected.content), /unverified revision/);
    } finally {
      clearTimeout(barrierTimer);
      releaseVerifier.resolve();
      await verifier;
    }
    await waitFor('verify');
    const verifiedWithShell = resultsByTask.get('verify').find(({ name, args }) => name === 'swarm_board' && args.action === 'verify');
    const shell = assertVerifierShell(verifiedWithShell?.result);
    const usedTemp = resultsByTask.get('verify').find(({ name, args }) => name === 'swarm_board' &&
      args.action === 'verify' && args.useTempDir === true);
    const temp = await assertTempVerification(usedTemp?.result, workspace);
    console.log('Native verifier useTempDir: ' + temp + '. Workspace remained unchanged; disposable root was cleaned.');

    assert.equal(resultsByTask.get('verify').filter(({ name, args, result }) =>
      name === 'swarm_board' && args.action === 'report' && !result.isError).length, 2);
    assert.deepEqual(Object.fromEntries([...children]), {
      scout: { sandbox: 'read-only', approval: 'never' },
      first: { sandbox: 'workspace-write', approval: 'never' },
      second: { sandbox: 'workspace-write', approval: 'never' },
      verify: { sandbox: 'read-only', approval: 'never' },
    });
    const done = await run(board('status'));
    assert.deepEqual(done.leases, []);
    assert.ok(done.tasks.every(task => task.status === 'completed'));
    assert.ok(done.tasks.filter(task => task.role === 'coder').every(task => task.verified));
    assert.deepEqual(await run(board('finalize')), done);
    assert.deepEqual(done.tasks.filter(task => task.role === 'coder').map(task => [task.revision, task.modifiedFiles]),
      assigned.tasks.filter(task => task.role === 'coder').map(task => [task.revision + 1, [task.id + '.txt']]));
    await run(board('plan', { tasks: [
      { id: 'overlap-a', role: 'coder', writeScopes: [first] },
      { id: 'overlap-b', role: 'coder', writeScopes: [first] },
    ] }));
    await assign('overlap-a');
    const rejectedOverlap = await call(board('assign', { taskId: 'overlap-b' }));
    assert.equal(rejectedOverlap.isError, true);
    assert.match(transcript(rejectedOverlap.content), /scope_conflict/);
    await run(board('release', { taskId: 'overlap-a' }));
    console.log('Independent review: provisional verifier receipts, pre-end finalization denial, and native overlap assignment rejection passed.');
    return shell;
  } finally {
    try {
      await handle?.dispose();
    } finally {
      unlistenEnd();
      unlistenResult();
      unlistenCreated();
      unregister();
    }
  }
}

export async function verifySelfAudit(root, fromHost, cwd) {
  const { LlmAdapter } = await fromHost('@deepseek-ai/dsh-llm');
  const { legacy, use: useNative, ptc } = await nativeTransport(root, fromHost);
  const runtime = root.get('ppRuntime');
  const sessionId = randomUUID();
  const provider = `powerpack-verifier-${sessionId}`;
  const workspace = join(cwd, 'self-audit');
  await mkdir(workspace);
  await writeFile(join(workspace, 'verifier.test.cjs'), verifierSource);

  const results = [];
  const end = Promise.withResolvers();
  let verifier, verifierShape;
  class VerifierFixture extends LlmAdapter {
    async *stream({ messages }) {
      const calls = messages.filter(message => message.role === 'tool');
      if (!calls.length) {
        yield* toolCalls([['swarm_board', { action: 'verify', command: verifyCommand }]]);
      } else if (calls.length === 1) {
        // The smoke checks report separately, including on a host with no sandbox backend.
        yield* toolCalls([['swarm_board', { action: 'report', taskId: 'parent-verification', result: 'changes_requested', notes: 'fixture review token=privateValue' }]]);
      } else {
        yield* textReply('Verifier recorded the fixture review.');
      }
    }
  }
  const unregister = root.llm.registerAdapter([provider], new VerifierFixture());
  const unlistenCreated = root.on('agent/created', ({ agent }) => {
    if (agent.session.header.parentSession !== sessionId) return;
    verifier = agent;
    useNative(agent.ctx.tools, agent);
    assert.equal(root.sandboxPolicy.resolve({ session: agent.session }).mode, 'read-only');
  }, { global: true });
  const unlistenResult = root.on('tools/result', (exec, result) => {
    if (exec.agent === verifier && exec.name === 'swarm_board') {
      verifierShape ??= verifier.ctx.tools.get('swarm_board', verifier)?.parameters;
      results.push([exec.arguments.action, result]);
    }
  }, { global: true });
  const unlistenEnd = root.on('subagent/end', info => {
    if (info.id === verifier?.session.id) end.resolve(info.stopReason);
  }, { global: true });

  let handle, timer;
  try {
    handle = await root.agents.create({
      sessionId,
      agentOptions: { provider, model: 'fixture' },
      meta: { cwd: workspace, agentPreset: 'pp-self-audit' },
      setup: context => root.agentPresets.mount(context, 'pp-self-audit').then(() => undefined),
    });
    const { agent } = handle;
    if (await ptc(agent.ctx.tools, agent)) useNative(agent.ctx.tools, agent);
    root.permissionPresets.set(agent.session, 'workspace-write');
    runtime.beforeTool({ agent, name: 'edit', arguments: { file_path: 'verifier.test.cjs' } });
    const signal = AbortSignal.timeout(8000);
    const args = { description: 'Verify the latest revision', prompt: 'Check the fixture.', ...(legacy && { run_in_background: false }) };
    const name = 'subagent_verifier', id = randomUUID();
    const tools = agent.ctx.tools;
    const result = legacy
      ? await tools.execute({ name, arguments: args, callId: id, signal, agent })
      : (await tools.execute({ calls: [{ type: 'tool-call', name, arguments: JSON.stringify(args), id }], signal, agent })).results[0].result;
    assert.equal(result.isError, false, JSON.stringify(result.content));
    assert.equal(await Promise.race([
      end.promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Independent verifier did not finish')), 8000); }),
    ]), 'completed');
    assert.deepEqual(results.map(([action]) => action), ['verify', 'report']);
    assert.equal(results[1][1].isError, false, JSON.stringify(results[1][1].content));
    assert.equal(verifierShape.properties.notes.type, 'string');
    assert.equal(Object.hasOwn(verifierShape.properties, 'tasks'), false);
    const evidence = JSON.stringify(runtime.statusFor(agent).verification);
    assert.match(evidence, /fixture review token=\[REDACTED\]/);
    assert.doesNotMatch(evidence, /privateValue/);
    assert.match(runtime.completionIssue(agent), /review: fixture review token=\[REDACTED\]/);
    assert.match(runtime.completionIssue(agent), /unverified revision \(dirty: verifier\.test\.cjs/);
    return assertVerifierShell(results[0][1]);
  } finally {
    clearTimeout(timer);
    unlistenEnd();
    unlistenResult();
    unlistenCreated();
    unregister();
    await handle?.dispose();
  }
}
