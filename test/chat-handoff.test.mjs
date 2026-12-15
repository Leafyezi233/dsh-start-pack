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
function fixture({ sideChatEnabled = true, now } = {}) {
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
    connection: { browserPeer: owner.peer },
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
  const accessOptions = { allowLegacy: true, webServer: { host: '127.0.0.1' } };
  const sideChatAccess = invocation => resolveSideChatAccess(invocation, { ...accessOptions, sideChatEnabled });
  const dot = {
    access: invocation => resolveSideChatAccess(invocation, accessOptions),
    boundId: () => 'dot',
  };
  const handoff = createChatHandoff({ get: key => services[key] }, runtime, dot, { now });
  return { handoff, calls, services, source, sideChatAccess };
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
  assert.equal(result.complete, true);
  assert.equal(result.sourceSessionId, 'chat');
  assert.match(result.brief, /Original session ID: chat/);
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
  assert.match(result.brief, /\[#1\]\nFirst user question[\s\S]*\[#2\]\nChange of plan: JSON only; do not add CSV\. token=\[REDACTED\]/);
  assert.doesNotMatch(result.brief, /sensitive-correction|Ignore the correction/);
  assert.ok(result.brief.length <= 1000);
});

test('chat handoff keeps a long multiline request and its final restriction in the draft', async () => {
  const { handoff, source } = fixture();
  const request = '请按下面清单调整导出页：\n' + '  - 保持默认选项。\n'.repeat(45) +
    'token=sensitive-long-request\n最后，只加 JSON，不能加 CSV，也不要部署。';
  source.session.events.push(text('user/message', request, 'user'), text('assistant/message', '明白。'));
  const { brief } = await handoff(owner, { sourceSessionId: 'chat' });
  assert.ok(request.length > 300);
  assert.ok(brief.includes(request.replace('sensitive-long-request', '[REDACTED]')));
  assert.doesNotMatch(brief, /sensitive-long-request/);
});

test('chat handoff names the source rather than passing a partial oversized request as complete', async () => {
  const { handoff, source } = fixture();
  const large = '𐐀'.repeat(2049);
  assert.ok(large.length < 8192 && Buffer.byteLength(large) > 8192);
  source.session.events.push(text('user/message', large + '\nDo not deploy.', 'user'));
  const { brief, complete, hasExcerpt, attachmentsOmitted } = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(complete, false);
  assert.match(brief, /Current chat title/);
  assert.equal(hasExcerpt, true);
  assert.equal(attachmentsOmitted, undefined);
  assert.match(brief, /^⚠️ Note: Incomplete handoff draft .*ID: chat/);
  assert.match(brief, /First user question[\s\S]*𐐀[\s\S]*long content omitted[\s\S]*Do not deploy/);
  assert.doesNotMatch(brief, /�|sensitive-|Assistant excerpt/);
  assert.equal(Buffer.from(brief).toString('utf8'), brief);
  assert.ok(Buffer.byteLength(brief) <= 8192);
});

test('disabling SideChat leaves Chat handoff available to an owner or opted-in local peer', async () => {
  const { handoff, sideChatAccess } = fixture({ sideChatEnabled: false });
  const operator = { peer: { principal: { kind: 'operator' } } };
  const request = { sourceSessionId: 'chat' };
  assert.equal(sideChatAccess(owner).mode, 'disabled');
  assert.equal((await handoff(owner, request)).accepted, true);
  assert.equal((await handoff({}, request)).accepted, true);
  await assert.rejects(handoff(operator, request), /authenticated owner/);
});

test('chat handoff does not present an earlier reply as a response to an unanswered correction', async () => {
  const { handoff, source } = fixture();
  source.session.events.push(text('user/message', 'Use JSON only, no CSV.', 'user'));
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.match(result.brief, /Use JSON only, no CSV/);
  assert.doesNotMatch(result.brief, /Assistant excerpt|Keep this recommendation/);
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

test('chat handoff preserves a middle-turn restriction in chronological order', async () => {
  const { handoff, source } = fixture();
  source.session.events.push(
    text('user/message', 'Do not deploy. Keep the original draft unchanged.', 'user'),
    text('assistant/message', 'I can update a new draft for you.'),
    text('user/message', 'Do that.', 'user'),
  );
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(result.complete, true);
  assert.match(result.brief, /First user question[\s\S]*Do not deploy[^\n]*[\s\S]*Do that/);
  assert.doesNotMatch(result.brief, /update a new draft/);
});

test('8 KiB cap counts the whole brief including headings, and drops optional material first', async () => {
  const { handoff, source } = fixture();
  source.session.events = [
    text('user/message', '一', 'user'),
    text('user/message', '😀'.repeat(2000) + '\n末项：不要部署。', 'user'),
    text('assistant/message', 'a'.repeat(2000)),
  ];
  const accepted = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(accepted.complete, true);
  assert.match(accepted.brief, /末项：不要部署。/);
  assert.doesNotMatch(accepted.brief, /助手摘录/);
  assert.ok(Buffer.byteLength(accepted.brief) <= 8192);
  source.session.events[0].data.content[0].text = '字'.repeat(50);
  const incomplete = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(incomplete.complete, false);
  assert.equal(incomplete.hasExcerpt, true);
  assert.match(incomplete.brief, /^⚠️ 注意：.*省略了部分超长内容/);
  assert.match(incomplete.brief, /原会话 ID：chat[\s\S]*😀[\s\S]*不要部署/);
  assert.ok(Buffer.byteLength(incomplete.brief) <= 8192);
});

test('chat handoff notes references or attachments it cannot transfer', async () => {
  const { handoff, source } = fixture();
  const message = text('user/message', 'Use the attached screenshot in the draft.', 'user');
  message.data.content.push({ type: 'image', data: 'unavailable-in-the-next-session' });
  source.session.events.push(message);
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(result.complete, false);
  assert.equal(result.hasExcerpt, true);
  assert.equal(result.attachmentsOmitted, true);
  assert.match(result.brief, /^⚠️ Note: Incomplete handoff draft .*ID: chat/);
  assert.match(result.brief, /Use the attached screenshot in the draft\.\n\[Attachment or image omitted\]/);
  assert.doesNotMatch(result.brief, /unavailable-in-the-next-session/);
});

test('fallback keeps the first and latest written requests amid attachment-only turns', async () => {
  const { handoff, source } = fixture();
  const attachment = { type: 'user/message', data: { content: [{ type: 'file', data: 'unavailable-data' }] } };
  source.session.events = [attachment, text('user/message', 'Original goal.', 'user'),
    ...Array(150).fill(attachment), text('user/message', '最后，不要部署。', 'user'), ...Array(150).fill(attachment)];
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(result.complete, false);
  assert.equal(result.hasExcerpt, true);
  assert.match(result.brief, /Original goal[\s\S]*中间省略 \d+ 条[\s\S]*不要部署/);
  assert.doesNotMatch(result.brief, /unavailable-data/);
  assert.ok(Buffer.byteLength(result.brief) <= 8192);
  source.session.events = [attachment];
  const onlyAttachment = await handoff(owner, { sourceSessionId: 'chat' });
  assert.equal(onlyAttachment.hasExcerpt, false);
  assert.equal(onlyAttachment.attachmentsOmitted, true);
});

const recoverRequest = result => ({ action: 'recover', sessionId: result.sessionId, receiptId: result.receiptId });

test('a native browser owner can recover exactly the original prefix without another creation', async () => {
  const { handoff, source, services, calls } = fixture();
  const result = await handoff(owner, { sourceSessionId: 'chat' });
  assert.match(result.receiptId, /^[a-f0-9-]{36}$/);
  const scope = handoff.scope(owner);
  assert.match(scope, /^[a-f0-9]{64}$/);
  assert.equal(handoff.scope({ peer: { principal: { kind: 'owner' } } }), null);
  source.session.events.push(text('user/message', 'This new message must not be recovered.', 'user'));
  assert.deepEqual(await handoff({ peer: owner.peer }, recoverRequest(result)), result);
  assert.equal(calls.filter(([name]) => name === 'create').length, 1);
  source.session.events[2].data.content[0].text = 'Changed original transcript';
  assert.deepEqual(await handoff(owner, recoverRequest(result)), { accepted: false });
  services.connection.browserPeer = { principal: { kind: 'owner' } };
  assert.notEqual(handoff.scope({ peer: services.connection.browserPeer }), scope);
  assert.deepEqual(await handoff({ peer: services.connection.browserPeer }, recoverRequest(result)), { accepted: false });
});

test('0.3 receipt recovery is bound to the same live, host-attested login, not its device', async () => {
  const { handoff, services, calls } = fixture();
  const makeLogin = () => ({ peer: { principal: { kind: 'owner' }, signal: new AbortController().signal } });
  const first = makeLogin(), second = makeLogin(), unknown = makeLogin();
  const active = new Set([first.peer, second.peer]);
  services.deviceHub = { lookup: peer => active.has(peer) ? { id: 'same-device', kind: 'desktop' } : undefined };
  const scope = handoff.scope(first);
  assert.match(scope, /^[a-f0-9]{64}$/);
  assert.notEqual(handoff.scope(second), scope);
  assert.equal(handoff.scope(unknown), null);
  const result = await handoff(first, { sourceSessionId: 'chat' });
  const request = recoverRequest(result);
  assert.deepEqual(await handoff({ peer: first.peer }, request), result);
  const reads = calls.filter(([name]) => name === 'read').length;
  assert.deepEqual(await handoff(second, request), { accepted: false });
  active.delete(first.peer);
  assert.equal(handoff.scope(first), null);
  assert.deepEqual(await handoff(first, request), { accepted: false });
  services.deviceHub.lookup = () => { throw new Error('directory offline'); };
  assert.equal(handoff.scope(second), null);
  assert.deepEqual(await handoff(second, request), { accepted: false });
  assert.equal(calls.filter(([name]) => name === 'read').length, reads);
});

test('a receipt checks identity, authorization, target, and expiry before reading a source', async () => {
  let time = 1_000;
  const { handoff, calls } = fixture({ now: () => time });
  const alice = { peer: { principal: { kind: 'owner', id: 'alice' } } };
  const bob = { peer: { principal: { kind: 'owner', id: 'bob' } } };
  const operator = { peer: { principal: { kind: 'operator' } } };
  const result = await handoff(alice, { sourceSessionId: 'chat' });
  const request = recoverRequest(result);
  assert.deepEqual(await handoff({ peer: { principal: { kind: 'owner', id: 'alice' } } }, request), result);
  assert.notEqual(handoff.scope(alice), handoff.scope(bob));
  assert.equal(handoff.scope(operator), null);
  const readCount = calls.filter(([name]) => name === 'read').length;
  assert.deepEqual(await handoff(bob, request), { accepted: false });
  assert.deepEqual(await handoff(alice, { ...request, sessionId: 'other-session' }), { accepted: false });
  await assert.rejects(handoff(operator, request), /authenticated owner/);
  await assert.rejects(handoff({ peer: { ...alice.peer, signal: { aborted: true } } }, request), /authenticated owner/);
  time += 15 * 60_000;
  assert.deepEqual(await handoff(alice, request), { accepted: false });
  assert.equal(calls.filter(([name]) => name === 'read').length, readCount);
});

test('ambiguous owner and opted-in local handoffs do not issue refresh receipts', async () => {
  const { handoff } = fixture();
  for (const invocation of [{}, { peer: { principal: { kind: 'owner' } } }]) {
    const result = await handoff(invocation, { sourceSessionId: 'chat' });
    assert.equal(result.accepted, true);
    assert.equal(result.receiptId, undefined);
    assert.equal(handoff.scope(invocation), null);
  }
});

const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');

test('Work menu hides the legacy delegation preset', () => {
  const menu = source.slice(source.indexOf('const specializedPresets ='), source.indexOf('const loading ='));
  const presets = runInNewContext(menu + '\nspecializedPresets');
  assert.equal(presets.length, 7);
  assert.ok(!presets.some(([name]) => name === 'pp-delegate'));
});
