import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const modesSource = await readFile(new URL('../client/05-modes-dot-nav.js', import.meta.url), 'utf8');
const hudSource = await readFile(new URL('../client/06-dot-rail-hud.js', import.meta.url), 'utf8');
const start = modesSource.indexOf('const validDotId');
const end = modesSource.indexOf('function createDotNavigation');
const helpers = modesSource.slice(start, end);
const chat = '9a0ee7a5-35a1-478c-9adb-e059f4c6f01c';
const work = 'd90d1fb1-7949-4c40-a83d-54026856cb01';
const other = '5760aaac-a4cf-490c-9bfc-367aa4a6cb74';
const receipt = '26504965-7a21-4ed3-9f5f-4648eccb27f8';
const scope = 'owner:' + 'a'.repeat(64);
const unrelatedOwner = 'owner:' + 'b'.repeat(64);
const brief = 'Private title\nDo not deploy.\nContinue implementation.';
const key = 'powerpack.chatHandoffs.v2';
const reply = props => ({ ok: true, value: {
  accepted: true, sessionId: work, targetPreset: 'pp-build', sourceSessionId: chat, complete: true, receiptId: receipt, brief, ...props,
} });
const flush = () => new Promise(resolve => setImmediate(resolve));
const comparable = value => JSON.parse(JSON.stringify(value));

function fakeClock() {
  let now = 0, id = 0;
  const timeouts = new Map();
  const add = (callback, delay, recurring) => {
    timeouts.set(++id, { callback, due: now + delay, delay: recurring ? delay : null });
    return id;
  };
  return {
    get now() { return now; },
    setTimeout: (fn, ms) => add(fn, ms, false),
    setInterval: (fn, ms) => add(fn, ms, true),
    clearTimeout: id => timeouts.delete(id),
    clearInterval: id => timeouts.delete(id),
    advance(ms) {
      const target = now + ms;
      for (;;) {
        const next = [...timeouts].filter(([, t]) => t.due <= target).sort((a, b) => a[1].due - b[1].due || a[0] - b[0])[0];
        if (!next) break;
        const [id, t] = next;
        now = t.due;
        if (t.delay) t.due += t.delay;
        else timeouts.delete(id);
        t.callback();
      }
      now = target;
    },
  };
}

function makeFixture({
  storage = new Map(), statusScope = scope, initial = chat, projectionDelay = 0, composerReadyAt = 0,
  draftPresent = false, rejectStorage = false, createResponse = reply(), recoverResponse = reply(), createGate,
} = {}) {
  const requests = [], fills = [], copies = [], navigation = [], listeners = new Set(), visibilityListeners = new Set();
  const clock = fakeClock();
  const toast = { textContent: '', setAttribute(key, value) { this[key] = value; }, remove() {} };
  const document = {
    body: { append(node) { assert.equal(node, toast); } },
    createElement() { return toast; },
    visibilityState: 'visible',
    addEventListener(event, cb) { if (event === 'visibilitychange') visibilityListeners.add(cb); },
    removeEventListener(event, cb) { if (event === 'visibilitychange') visibilityListeners.delete(cb); },
  };
  let active = initial;
  function setActive(next) { active = next; for (const f of listeners) f(); }
  const services = {
    connection: { rpc: { async call(path, method, { args: { request } }) {
      requests.push([path, method, comparable(request)]);
      if (request.action === 'recover') return recoverResponse;
      if (createGate) await createGate;
      return createResponse;
    } } },
    sessions: { list: { subscribe(cb) { listeners.add(cb); return () => listeners.delete(cb); } } },
    uiWorkspace: { async openSession(id) {
      navigation.push(id);
      if (projectionDelay) clock.setTimeout(() => setActive(id), projectionDelay);
      else setActive(id);
    } },
  };
  const env = {
    ...clock, document, ctx: { get: key => services[key] }, NAMESPACE: 'powerpack',
    primaryPresets: [['pp-build']], specializedPresets: [],
    activeMainId: () => active,
    fillMainComposer(_ctx, draft, options) {
      assert.equal(options.expectedSessionId, work);
      assert.equal(active, work);
      assert.equal(options.requireEmpty, true);
      if (draftPresent) {
        options.onDraftPresent();
        return false;
      }
      if (clock.now < composerReadyAt) return false;
      fills.push(draft);
      return true;
    },
    sessionStorage: {
      getItem(k) { if (rejectStorage) throw new Error('blocked storage'); return storage.get(k) ?? null; },
      setItem(k, v) { if (rejectStorage) throw new Error('blocked storage'); storage.set(k, v); },
      removeItem(k) { if (rejectStorage) throw new Error('blocked storage'); storage.delete(k); },
    },
    navigator: { clipboard: { async writeText(text) { copies.push(text); } } },
    jsx: (tag, fields) => ({ tag, ...fields }),
    jsxs: (tag, fields) => ({ tag, ...fields }),
    useState(initial) { return [initial === false ? true : initial, () => {}]; },
    useRef() { return {}; },
    icon(name) { return { tag: 'svg', name }; },
    useEffect() {},
    useSyncExternalStore(_subscribe, getSnapshot) { return getSnapshot(); },
  };
  const { modes, Preview } = runInNewContext(helpers + '\n' +
    'const notice = createHandoffAttachmentToast(ctx, key => key); notice.mount();' +
    '({ modes: createModeActions(ctx, notice.show), Preview: HandoffPreview })', env);
  modes.authorizeHandoff(statusScope);
  return {
    modes, Preview, clock, fills, copies, navigation, requests, storage, setActive, toast,
    setHidden() { document.visibilityState = 'hidden'; for (const f of visibilityListeners) f(); },
    notice: id => modes.handoffNotice(id, statusScope),
    start: () => modes.continueInWork(chat, statusScope),
  };
}

function descendants(row) {
  if (!row || typeof row !== 'object') return [];
  if (Array.isArray(row)) return row.flatMap(descendants);
  return [row, ...descendants(row.children)];
}

test('navigation permits old active projection and a late composer but inserts exactly once', async () => {
  const f = makeFixture({ projectionDelay: 120, composerReadyAt: 500 });
  const pending = f.start();
  assert.equal(f.start(), pending);
  await flush();
  f.clock.advance(499);
  assert.deepEqual(f.fills, []);
  f.clock.advance(100);
  assert.equal(await pending, work);
  assert.equal(f.requests.length, 1);
  assert.deepEqual(f.navigation, [work]);
  assert.deepEqual(f.fills, [brief]);
  assert.equal(f.notice(work).manual, false);
  assert.deepEqual(f.copies, []);
});

test('a third session during navigation permanently stops auto-fill', async () => {
  const f = makeFixture({ projectionDelay: 120 });
  const pending = f.start();
  await flush();
  f.setActive(other);
  f.setActive(chat);
  f.clock.advance(500);
  await pending;
  assert.deepEqual(f.fills, []);
  assert.equal(f.notice(work).manual, true);
  assert.equal(f.notice(chat).sessionId, work);
  assert.deepEqual(f.copies, []);
});

test('leaving while the RPC is pending does not open the work session even if the source reappears', async () => {
  const gate = Promise.withResolvers();
  const f = makeFixture({ createGate: gate.promise });
  const pending = f.start();
  f.setActive(other);
  f.setActive(chat);
  gate.resolve();
  await pending;
  assert.deepEqual(f.navigation, []);
  assert.equal(f.notice(chat).sessionId, work);
});

test('leaving the target, a hidden page, and a slow projection only leave an explicit preview', async () => {
  for (const scenario of ['leave target', 'hidden', 'timeout']) {
    const f = makeFixture(scenario === 'timeout' ? { projectionDelay: 2200 } : { composerReadyAt: 500 });
    const pending = f.start();
    await flush();
    if (scenario === 'leave target') { f.setActive(null); f.setActive(work); }
    if (scenario === 'hidden') f.setHidden();
    f.clock.advance(2500);
    await pending;
    assert.deepEqual(f.fills, [], scenario);
    assert.deepEqual(f.copies, [], scenario);
    assert.equal(f.notice(work).manual, true, scenario);
  }
});

test('does not replace a populated target or copy in the background', async () => {
  const f = makeFixture({ draftPresent: true });
  await f.start();
  assert.deepEqual(f.fills, []);
  assert.deepEqual(f.copies, []);
  assert.equal(f.notice(work).manual, true);
  const buttons = descendants(f.Preview({ sessionId: work, scope, modes: f.modes, t: x => x, header: true }));
  buttons.find(x => x.children === 'chatHandoffCopy').onClick();
  assert.equal(f.copies.length, 1);
});

test('reload offers manual reauthorization without storing text or reinserting the draft', async () => {
  const f = makeFixture();
  await f.start();
  const stored = JSON.parse(f.storage.get(key));
  assert.equal(stored.scope, scope);
  assert.equal(stored.rows.length, 1);
  assert.deepEqual(Object.keys(stored.rows[0]).sort(), ['expiresAt', 'receiptId', 'sessionId']);
  assert.doesNotMatch(f.storage.get(key), /Do not deploy|Private title/);
  const reloaded = makeFixture({ storage: f.storage, initial: work });
  assert.equal(reloaded.notice(work)?.receiptId, receipt);
  assert.equal(reloaded.notice(work).brief, undefined);
  assert.deepEqual(reloaded.requests, []);
  await reloaded.modes.recoverHandoff(work, scope);
  assert.deepEqual(reloaded.requests[0], ['/api', 'powerpack/chatHandoff', { action: 'recover', sessionId: work, receiptId: receipt }]);
  assert.equal(reloaded.notice(work).brief, brief);
  assert.deepEqual(reloaded.fills, []);
  assert.deepEqual(reloaded.copies, []);
});

test('denied or expired recovery and owner switches do not reveal the old excerpt', async () => {
  const f = makeFixture();
  await f.start();
  const newOwner = makeFixture({ storage: new Map(f.storage), statusScope: unrelatedOwner, initial: work });
  await newOwner.modes.recoverHandoff(work, unrelatedOwner);
  assert.equal(newOwner.notice(work), undefined);
  assert.equal(newOwner.storage.has(key), false);
  assert.deepEqual(newOwner.requests, []);
  const lost = makeFixture({ storage: new Map(f.storage), initial: work, recoverResponse: { ok: true, value: { accepted: false } } });
  await lost.modes.recoverHandoff(work, scope);
  assert.equal(lost.notice(work).error, 'chatHandoffExpired');
  assert.equal(lost.notice(work).brief, undefined);
  assert.equal(lost.storage.has(key), false);
  f.modes.authorizeHandoff(undefined);
  assert.equal(f.notice(work), undefined);
  assert.equal(f.storage.has(key), true);
  f.modes.authorizeHandoff(scope);
  assert.equal(f.notice(work).brief, undefined);
});

test('legacy and unavailable session storage retain a same-page preview without promising reload recovery', async () => {
  for (const extra of [{ statusScope: 'temporary-owner' }, { rejectStorage: true }]) {
    const f = makeFixture(extra);
    await f.start();
    assert.equal(f.notice(work).brief, brief);
    assert.equal(f.notice(work).canRecover, false);
    assert.equal(f.storage.has(key), false);
    f.modes.authorizeHandoff(undefined);
    assert.equal(f.notice(work), undefined);
  }
});

test('nonblank work session HUD exposes Handoff Preview without requiring tool or watermark activity', () => {
  assert.match(hudSource, /&& !handoffPreview\) return null/);
  assert.match(hudSource, /handoffPreview && jsx\(HandoffPreview, \{ sessionId: scopedSessionId, scope: handoffScope, modes, t, header: true \}\)/);
});

test('polished preview hides only the visible source identifier, without changing copy or navigation', async () => {
  const original = 'From read-only Chat: Test\nOriginal session ID: ' + chat + '\n\nDo not deploy.';
  const f = makeFixture({ createResponse: reply({ brief: original }) });
  await f.start();
  const tree = descendants(f.Preview({ sessionId: work, scope, modes: f.modes, t: x => x }));
  const trigger = tree.find(x => x['aria-label'] === 'chatHandoffPreview' && x.tag === 'button');
  const panel = tree.find(x => x.tag === 'section');
  assert.equal(trigger['aria-controls'], panel.id);
  const excerpt = tree.find(x => x.tag === 'pre');
  assert.equal(excerpt.children, 'From read-only Chat: Test\n\nDo not deploy.');
  tree.find(x => x.children === 'chatHandoffCopy').onClick();
  assert.deepEqual(f.copies, [original]);
  tree.find(x => x.children === 'chatHandoffOpenSource').onClick();
  assert.deepEqual(f.navigation, [work, chat]);
});

test('incomplete handoff offers the original chat as the only primary action', async () => {
  const f = makeFixture({ createResponse: reply({ complete: false }) });
  await f.start();
  const tree = descendants(f.Preview({ sessionId: work, scope, modes: f.modes, t: x => x }));
  assert.ok(tree.some(x => x.children === 'chatHandoffIncomplete'));
  assert.ok(tree.some(x => x.children === 'chatHandoffReadOriginal'));
  assert.equal(tree.some(x => x.tag === 'pre' || x.children === 'chatHandoffCopy'), false);
  const original = tree.find(x => x.children === 'chatHandoffOpenSource');
  assert.match(original.className, /\bpp-action-primary\b/);
  original.onClick();
  assert.deepEqual(f.navigation, [work, chat]);
  assert.deepEqual(f.fills, []);
  assert.deepEqual(f.copies, []);
});


test('warned partial drafts are inserted only into the empty target and recover to preview only', async () => {
  const partial = '⚠️ Note: Incomplete handoff draft (attachment omitted). Check the original Chat (ID: ' + chat + ') before sending.\n\nTitle\nOriginal session ID: ' + chat + '\n\nDo not deploy.';
  const response = reply({ complete: false, hasExcerpt: true, brief: partial });
  const f = makeFixture({ createResponse: response });
  await f.start();
  assert.deepEqual(f.fills, [partial]);
  assert.deepEqual(f.copies, []);
  assert.doesNotMatch(f.storage.get(key), /Do not deploy/);
  const tree = descendants(f.Preview({ sessionId: work, scope, modes: f.modes, t: x => x }));
  assert.ok(tree.some(x => x.children === 'chatHandoffIncomplete'));
  assert.match(tree.find(x => x.children === 'chatHandoffOpenSource').className, /pp-action-primary/);
  assert.match(tree.find(x => x.tag === 'pre').children, /^⚠️ Note:[\s\S]*Do not deploy/);
  assert.ok(!tree.find(x => x.tag === 'pre').children.includes(chat));
  tree.find(x => x.children === 'chatHandoffCopy').onClick();
  assert.deepEqual(f.copies, [partial]);
  const recovered = makeFixture({ storage: f.storage, initial: work, recoverResponse: response });
  await recovered.modes.recoverHandoff(work, scope);
  assert.equal(recovered.notice(work).hasExcerpt, true);
  assert.deepEqual(recovered.fills, []);
  assert.deepEqual(recovered.copies, []);
  const occupied = makeFixture({ createResponse: response, draftPresent: true });
  await occupied.start();
  assert.deepEqual(occupied.fills, []);
});


test('attachment handoff shows a brief status only in its new Work window and not on refresh', async () => {
  const withAttachment = reply({ complete: false, hasExcerpt: true, attachmentsOmitted: true });
  const f = makeFixture({ createResponse: withAttachment, projectionDelay: 150, composerReadyAt: 300 });
  const pending = f.start();
  assert.equal(f.start(), pending, 'duplicate clicks reuse the one request');
  await flush();
  f.clock.advance(149);
  assert.equal(f.toast.textContent, '');
  f.clock.advance(151);
  await pending;
  assert.equal(f.toast.role, 'status');
  assert.equal(f.toast.textContent, 'chatHandoffAttachmentsOmitted');
  assert.deepEqual(f.fills, [brief]);
  const recovered = makeFixture({ storage: f.storage, initial: work, recoverResponse: withAttachment });
  await recovered.modes.recoverHandoff(work, scope);
  assert.equal(recovered.toast.textContent, '');
  f.clock.advance(4000);
  assert.equal(f.toast.textContent, '');
});

test('text-only and cancelled handoffs never show an attachment toast', async () => {
  const long = makeFixture({ createResponse: reply({ complete: false, hasExcerpt: true }) });
  await long.start();
  assert.equal(long.toast.textContent, '');
  const gate = Promise.withResolvers();
  const cancelled = makeFixture({ createGate: gate.promise, createResponse: reply({ attachmentsOmitted: true }) });
  const pending = cancelled.start();
  await flush();
  cancelled.setActive(other);
  gate.resolve();
  await pending;
  assert.equal(cancelled.toast.textContent, '');
});

test('attachment-only handoff shows status without filling or moving focus, and clears on navigation', async () => {
  const f = makeFixture({ createResponse: reply({ complete: false, hasExcerpt: false, attachmentsOmitted: true }) });
  await f.start();
  assert.equal(f.toast.textContent, 'chatHandoffAttachmentsOmitted');
  assert.deepEqual(f.fills, []);
  f.setActive(other);
  assert.equal(f.toast.textContent, '');
});
