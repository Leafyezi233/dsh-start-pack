import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNativeDot, prepareDotIndex } from '../lib/dot-concierge.js';
import { registerProjection } from '../lib/host-compat.js';
import { imageProjection, collectRetainedImages } from '../lib/image-payload-guard.js';

test('0.3 creation seeds the reservation using owned session data and releases it before rename', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'powerpack-data-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const operations = [], records = new Map();
  const services = {
    sessionData: {
      async create(id, meta, { seed }) {
        assert.equal(meta.agentPreset, 'pp-dot');
        assert.equal(meta.cwd, join(directory, 'workspace'));
        assert.deepEqual(seed.map(e => [e.seq, e.type, e.data.turn]), [[0, 'turn/start', 1], [1, 'turn/end', 1]]);
        operations.push('create');
        return {
          async flush() { records.set(id, { header: meta, seed }); operations.push('flush'); },
          async close() { operations.push('close'); },
        };
      },
    },
    sessions: { prepare() { assert.fail('0.2 session preparation'); } },
    sessionController: { async rename({ sessionId }) {
      assert.ok(records.has(sessionId)); operations.push('rename');
    } },
    sessionQuery: {
      async observeSession(id) {
        if (!records.has(id)) throw Object.assign(new Error('unknown session'), { code: 'SESSION_QUERY_SESSION_NOT_FOUND' });
        const { header, seed } = records.get(id);
        return {
          header, cursor: seed.length - 1,
          get events() { assert.fail('deprecated synchronous observation'); },
          data: { readEvents: async (start, end) => seed.slice(start, end) },
          [Symbol.dispose]() { operations.push('release'); },
        };
      },
    },
    workspaceRegistry: { async create(path) {
      return { id: 'fixture', path, async attachSession(id) { assert.ok(records.has(id)); operations.push('attach'); } };
    } },
    agents: { get: () => undefined },
  };
  const dot = await createNativeDot({ get: name => services[name] }, { directory });
  const owner = { peer: { principal: { kind: 'owner' } } };
  const { dotSessionId } = await dot.remote(owner, {});
  assert.deepEqual(operations, ['create', 'flush', 'close', 'release', 'attach', 'rename']);
  assert.equal((await dot.remote(owner, {})).dotSessionId, dotSessionId);
  assert.equal(records.size, 1);
  assert.equal((await dot.remote(owner, { action: 'deliveryStatus', requestId: randomUUID(), sessionId: dotSessionId })).status, 'unconfirmed');
});

test('Dot reads fail closed on incomplete or noncontiguous history', async () => {
  await assert.rejects(prepareDotIndex({ seq: 1, readEvents: async () => [] }), /Incomplete/);
  await assert.rejects(prepareDotIndex({ seq: 1, readEvents: async () => [{ seq: 1 }] }), /Invalid/);
});

test('registration waits for the projection handle and drops it on disposal', async () => {
  const ready = Promise.withResolvers(), transitions = [];
  let boot, dispose;
  const read = registerProjection({
    inject(names, fn) {
      boot = fn({
        effect(fn) { dispose = fn(); },
        sessionProjections: { register() { return ready.promise; }, stateOf() { assert.fail('deprecated keyed read'); } },
      });
    },
  }, imageProjection, state => transitions.push(state));
  assert.equal(read({}), undefined);
  ready.resolve({ stateOf: s => s.id });
  await boot;
  assert.equal(read({ id: 'x' }), 'x');
  dispose();
  assert.equal(read({}), undefined);
  assert.deepEqual(transitions, [true, false]);
});

test('image state follows native offload indexes without reading or retaining payloads', () => {
  const image = { type: 'image', data: 'fixture-private-image' };
  const events = [
    { seq: 0, type: 'user/message', data: { content: [image, image] } },
    { seq: 1, type: 'assistant/message', data: { content: [image] } },
    { seq: 2, type: 'tool/result', data: { message: { content: [{ content: [image, image] }] } } },
    { seq: 3, type: 'image/offload', data: { targets: [{ seq: 0, imageIndexes: [0] }] } },
  ];
  const state = events.reduce(imageProjection.apply, imageProjection.init());
  assert.equal(state.user, 0);
  assert.doesNotMatch(JSON.stringify(state), /fixture-private-image/);
  assert.equal(imageProjection.stateSchema.parse(state), state);
  const session = { get eventAt() { assert.fail('deprecated'); }, get snapshotEvents() { assert.fail('deprecated'); } };
  assert.deepEqual(collectRetainedImages(session, [2, 1, 0, 2], state),
    [{ seq: 2, imageIndex: 0 }, { seq: 2, imageIndex: 1 }, { seq: 0, imageIndex: 1 }]);
  assert.throws(() => imageProjection.stateSchema.parse({ user: 0, indexes: { 0: [-1] } }));
});
