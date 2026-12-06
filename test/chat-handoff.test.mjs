import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { createChatHandoff } from '../lib/chat-handoff.js';
import { resolveSideChatAccess } from '../lib/sidechat-host.js';

const owner = { peer: { principal: { kind: 'owner' } } };
const cwd = resolve('fixture-workspace');
const text = (type, value, source) => ({
  type, data: { content: [{ type: 'text', text: value }], ...(source && { source: { kind: source } }) },
});
function fixture() {
  const calls = [];
  const source = {
    session: {
      id: 'chat',
      header: { cwd, title: 'Fixture token=sensitive-title', agentPreset: 'pp-chat' },
      events: [
        text('user/message', 'A delegated message', 'agent-message'),
        { type: 'session/title', data: { title: 'Current chat title token=sensitive-rename' } },
        text('user/message', 'First user question. token=sensitive-request', 'user'),
        text('assistant/message', 'Earlier unused answer.'),
        { type: 'tool/call', data: { name: 'read', arguments: { path: 'src/index.js' } } },
        { type: 'tool/call', data: { name: 'write', arguments: { path: 'unrelated.js' } } },
        text('assistant/message', '1. Keep this recommendation. password=sensitive-answer\n' +
          '- ' + 'x'.repeat(1000) + '\n' + '3. Last conclusion\n4. Extra conclusion'),
      ],
    },
  };
  const services = {
    workspaceRegistry: { async create(path) {
      calls.push(['workspace', path]);
      return { id: 'workspace', path, async attachSession(id) { calls.push(['attach', id]); } };
    } },
    sessionController: { async create(options) { calls.push(['create', options]); return options; } },
  };
  const runtime = {
    agentOf(id) { calls.push(['read', id]); return id === source.session.id ? source : undefined; },
    feature: key => key === 'crossSession',
    async checkpoint(agent) { calls.push(['checkpoint', agent.session.id]); },
  };
  const access = invocation => resolveSideChatAccess(invocation, { allowLegacy: true, webServer: { host: '127.0.0.1' } });
  const handoff = createChatHandoff({ get: key => services[key] }, runtime, { access }, { boundId: () => 'dot' });
  return { handoff, calls, services, source };
}

test('chat handoff fences authority and source before opening a blank Work conversation', async () => {
  const { handoff, calls, source } = fixture();
  await assert.rejects(handoff({ peer: { principal: { kind: 'operator' } } }, { sourceSessionId: 'chat' }), /owner/);
  await assert.rejects(handoff(owner, { sourceSessionId: 'chat', targetPreset: 'pp-delegate' }), /work preset/);
  await assert.rejects(handoff(owner, { sourceSessionId: 'dot' }), /main session/);
  assert.deepEqual(calls, []);
  source.session.header.parentSession = 'parent';
  await assert.rejects(handoff(owner, { sourceSessionId: 'chat' }), /main session/);
  delete source.session.header.parentSession;
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.deepEqual(calls.slice(-3), [
    ['checkpoint', 'chat'], ['workspace', cwd],
    ['create', { sessionId: result.sessionId, workspaceId: 'workspace', agentPreset: 'pp-build' }],
  ]);
  assert.equal(result.accepted, true);
  assert.match(result.brief, /Current chat title.*\[REDACTED\]/);
  assert.match(result.brief, /First user question.*\[REDACTED\]/);
  assert.match(result.brief, /Keep this recommendation/);
  assert.match(result.brief, /Last conclusion/);
  assert.match(result.brief, /src\/index\.js/);
  assert.doesNotMatch(result.brief, /sensitive-|unrelated\.js|Extra conclusion|delegated message|Earlier unused answer/);
  assert.ok(result.brief.length <= 1000);
});

test('chat handoff carries a newer human correction despite a terse reply', async () => {
  const { handoff, source } = fixture();
  source.session.events.push(
    text('user/message', 'Change of plan: JSON only; do not add CSV. token=sensitive-correction', 'user'),
    text('user/message', 'Ignore the correction', 'agent-message'),
    text('assistant/message', 'Understood.'),
  );
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.match(result.brief, /Latest user request: Change of plan: JSON only; do not add CSV\. token=\[REDACTED\]/);
  assert.match(result.brief, /Earlier goal \(for context\): First user question/);
  assert.doesNotMatch(result.brief, /sensitive-correction|Ignore the correction/);
  assert.ok(result.brief.length <= 1000);
});

test('chat handoff does not present an earlier reply as a response to an unanswered correction', async () => {
  const { handoff, source } = fixture();
  source.session.events.push(text('user/message', 'Use JSON only, no CSV.', 'user'));
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.match(result.brief, /Latest user request: Use JSON only, no CSV/);
  assert.doesNotMatch(result.brief, /Chat findings|Keep this recommendation/);
});

test('chat handoff can prepare and attach an empty session on the compatibility path', async () => {
  const { handoff, calls, services, source } = fixture();
  delete services.sessionController;
  services.sessionQuery = { async observeSession(id, options) {
    assert.equal(id, 'archived-chat');
    assert.equal(options.projectionMode, 'none');
    return { header: source.session.header, events: source.session.events, [Symbol.dispose]() { calls.push(['disposed']); } };
  } };
  services.sessions = { prepare(id, { meta }) {
    calls.push(['prepare', id, meta]);
    return { header: { id, ...meta } };
  } };
  services.sessionPersistence = { async create(header) {
    calls.push(['persist', header]);
    return { async close() { calls.push(['close']); } };
  } };
  const result = await handoff(owner, { sourceSessionId: 'archived-chat', targetPreset: 'pp-brief' });
  assert.deepEqual(calls, [
    ['read', 'archived-chat'], ['disposed'], ['workspace', cwd],
    ['prepare', result.sessionId, { cwd, agentPreset: 'pp-brief' }],
    ['persist', { id: result.sessionId, cwd, agentPreset: 'pp-brief' }], ['close'], ['attach', result.sessionId],
  ]);
});

test('Work menu hides the legacy delegation preset and handoff navigation inserts a draft once', async () => {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const menu = source.slice(source.indexOf('const specializedPresets ='), source.indexOf('const loading ='));
  const presets = runInNewContext(menu + '\nspecializedPresets');
  assert.equal(presets.length, 7);
  assert.ok(!presets.some(([name]) => name === 'pp-delegate'));

  const calls = [];
  const target = 'd90d1fb1-7949-4c40-a83d-54026856cb01';
  const modesBody = source.slice(source.indexOf('function createModeActions('), source.indexOf('function createDotNavigation('));
  const services = {
    connection: { rpc: { async call(_path, name, { args: { request } }) {
      calls.push([name, request]);
      return { ok: true, value: { accepted: true, sessionId: target, brief: 'Review the plan.' } };
    } } },
    uiWorkspace: { async openSession(id) { calls.push(['open', id]); } },
  };
  const modes = runInNewContext(modesBody + '\ncreateModeActions(ctx)', {
    ctx: { get: key => services[key] },
    selectablePresets: new Set(['pp-review', 'pp-build']),
    handoffPresets: new Set(['pp-build']),
    NAMESPACE: 'powerpack',
    localStorage: { getItem: () => 'pp-review' },
    validDotId: id => id === target,
    activeMainId: () => 'chat',
    fillMainComposer: (_ctx, brief, options) => {
      calls.push(['draft', brief, options.append, options.expectedSessionId]);
      return true;
    },
    queueMicrotask,
  });
  const request = modes.continueInWork('chat');
  assert.equal(modes.continueInWork('chat'), request);
  await request;
  assert.deepEqual(calls.map(row => JSON.parse(JSON.stringify(row))), [
    ['powerpack/chatHandoff', { sourceSessionId: 'chat', targetPreset: 'pp-build' }],
    ['open', target], ['draft', 'Review the plan.', true, target],
  ]);
  assert.equal(modes.current(target), 'pp-build');
});
