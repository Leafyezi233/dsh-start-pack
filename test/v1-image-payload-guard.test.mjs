import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPolicyAudit } from '../lib/audit.js';
import {
  collectRetainedImages, installImagePayloadGuard, isPayloadTooLargeFailure, offloadOldestImages,
} from '../lib/image-payload-guard.js';

function fixture(counts, config = {}) {
  const bySeq = new Map();
  const events = counts.map((count, index) => {
    const seq = index + 1;
    const type = seq % 2 ? 'user/message' : 'tool/result';
    const message = { content: Array.from({ length: count }, () => ({ type: 'image' })) };
    bySeq.set(seq, message);
    return { seq, type, data: type === 'user/message' ? message : { message } };
  });
  const writes = [];
  const session = {
    id: 'main', header: {}, events, surface: { nodes: events.map(event => event.seq) },
    eventAt: seq => events.find(event => event.seq === seq),
    deriveEventMessage: event => bySeq.get(event.seq),
    append(type, data) {
      writes.push([type, data]);
      for (const { seq, imageIndexes } of data.targets)
        for (const index of imageIndexes) bySeq.get(seq).content[index].offloaded = true;
    },
  };
  let route = { provider: 'default', model: 'before' };
  const agent = { session, model: { current: () => route } };
  const handlers = new Map();
  const audit = createPolicyAudit();
  installImagePayloadGuard({ on: (name, fn) => handlers.set(name, fn) }, config, audit);
  const next = () => ({ kind: 'enter', messages: [] });
  return {
    agent, session, audit, writes, handlers,
    step(nextRoute = route) { route = nextRoute; return handlers.get('agent/pre-step')({ agent }, next); },
    failure(failure, next = () => undefined) {
      return handlers.get('agent/request-error')({ agent, failure }, next);
    },
  };
}

test('route changes offload the oldest occurrences and preserve indexes of already omitted images', async () => {
  const f = fixture([2, 3]);
  await f.step();
  await f.step();
  assert.deepEqual(f.writes, []);
  await f.step({ provider: 'gateway', model: 'after' });
  assert.deepEqual(f.writes, [['image/offload', { targets: [
    { seq: 1, imageIndexes: [0, 1] },
    { seq: 2, imageIndexes: [0] },
  ] }]]);
  assert.deepEqual(collectRetainedImages(f.session), [{ seq: 2, imageIndex: 1 }, { seq: 2, imageIndex: 2 }]);
  const [event] = f.audit.snapshot().recent;
  assert.equal(event.type, 'image_offload_switch');
  assert.equal(event.offloaded, 3);
  assert.equal(event.kept, 2);
  assert.deepEqual(event.fromRoute, { provider: 'default', model: 'before' });
  assert.deepEqual(event.toRoute, { provider: 'gateway', model: 'after' });
});

test('zero disables proactive trimming and the master switch disables both paths', async () => {
  for (const config of [
    { compaction: { keepRecentImagesOnSwitch: 0 } },
    { features: { imagePayloadRecovery: false } },
  ]) {
    const f = fixture([5], config);
    await f.step();
    await f.step({ provider: 'default', model: 'after' });
    assert.deepEqual(f.writes, []);
    const result = await f.failure({ status: 413 });
    assert.deepEqual(result, config.features ? undefined : { kind: 'retry' });
  }
});

test('recognized 413 failures trim to two and halve the remainder; original errors keep their routing', async () => {
  const failures = [
    { status: 413 }, { code: 'INVALID_REQUEST', message: 'payload too large' },
    { code: 'INVALID_REQUEST', message: 'failed to buffer the request body: length limit exceeded' },
  ];
  const f = fixture([2, 3]);
  for (const failure of failures) {
    assert.ok(isPayloadTooLargeFailure(failure));
    assert.deepEqual(await f.failure(failure), { kind: 'retry' });
  }
  assert.deepEqual(f.audit.snapshot().recent.map(event => event.kept).reverse(), [2, 1, 0]);
  assert.equal(await f.failure({ status: 413 }, () => 'next'), 'next');
  assert.equal(isPayloadTooLargeFailure({ code: 'IMAGE_OFFLOAD_REQUIRED', status: 413 }), false);
  assert.equal(isPayloadTooLargeFailure({ status: 429, message: 'rate limit' }), false);
  const textOnly = fixture([0]);
  assert.equal(await textOnly.failure({ status: 413 }, () => 'next'), 'next');
  assert.deepEqual(textOnly.writes, []);
});

test('recovery stops at five per user message and allows another user message to recover', async () => {
  const f = fixture([64], { compaction: { keepRecentImagesOnSwitch: 0 } });
  for (let attempt = 0; attempt < 5; attempt++)
    assert.deepEqual(await f.failure({ status: 413 }), { kind: 'retry' });
  assert.equal(collectRetainedImages(f.session).length, 2);
  assert.equal(await f.failure({ status: 413 }, () => 'limit'), 'limit');
  f.session.events.push({ seq: 2, type: 'user/message', data: { content: [] } });
  assert.deepEqual(await f.failure({ status: 413 }), { kind: 'retry' });
});

test('summary recovery only trims its source range and a missing projection fails open to DSH', async () => {
  const f = fixture([3, 4]);
  const summary = f.handlers.get('compaction/summary-error');
  const error = { failure: { code: 'INVALID_REQUEST', message: 'request body too large' } };
  assert.equal(summary({ session: f.session, sourceEventSeqs: [2], error }, () => false), true);
  assert.deepEqual(f.writes[0][1], { targets: [{ seq: 2, imageIndexes: [0, 1] }] });
  assert.equal(summary({ session: f.session, sourceEventSeqs: [2], error, signal: AbortSignal.abort() }, () => 'aborted'), 'aborted');
  f.session.append = () => { throw new Error('requires a message projection'); };
  assert.deepEqual(offloadOldestImages(f.session, [1], 1), { ok: false, offloaded: 0 });
  assert.equal(await f.failure({ status: 413 }, () => 'original'), 'original');
  assert.equal(summary({ session: f.session, sourceEventSeqs: [1], error }, () => 'original'), 'original');
});

test('reloaded session seeds previous route from persisted modelSelection lastUsed', async () => {
  const same = fixture([5]);
  same.agent.ctx = {
    get: name => name === 'sessionProjections'
      ? { stateOf: () => ({ lastUsed: { provider: 'default', model: 'before' } }) }
      : undefined,
  };
  await same.step({ provider: 'default', model: 'before' });
  assert.deepEqual(same.writes, []);

  const switched = fixture([5]);
  switched.agent.ctx = {
    get: name => name === 'sessionProjections'
      ? { stateOf: () => ({ lastUsed: { provider: 'deepseek', model: 'deepseek-chat' } }) }
      : undefined,
  };
  await switched.step({ provider: 'gateway', model: 'claude' });
  assert.deepEqual(switched.writes, [['image/offload', { targets: [{ seq: 1, imageIndexes: [0, 1, 2] }] }]]);
  assert.equal(collectRetainedImages(switched.session).length, 2);
});

