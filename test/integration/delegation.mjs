import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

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

export async function verifyDelegation(root, fromHost, cwd) {
  const { createUserMessage, LlmAdapter } = await fromHost('@deepseek-ai/dsh-llm');
  const usePresentation = typeof root.tools.presentAs === 'function';
  const native = usePresentation ? undefined : await fromHost('@deepseek-ai/dsh-tool-registry-native');
  const useNative = tools => usePresentation ? tools.presentAs('native') : tools.setRoot(new native.NativeToolRegistry());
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
          command: 'node --test delegated.test.cjs',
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
    useNative(agent.ctx.tools);
    observations.push({
      id: agent.session.id,
      mode: root.sandboxPolicy.resolve({ session: agent.session }).mode,
      approval: root.approval.effectivePolicy(agent.session),
      tools: new Set((usePresentation ? agent.ctx.tools.schemas(agent) : agent.ctx.tools.getAll(agent)).map(({ name }) => name)),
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
    useNative(handle.agent.ctx.tools);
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
