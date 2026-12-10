import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { applyFeaturePolicy } from '../lib/feature-gate.js';
import { DEFAULT_SWARM } from '../lib/swarm-runtime.js';
import {
  modelSlot,
  nativeModelConfig,
  nativeDefaultFailure,
  requestedRoute,
  checkDefault,
  verifyChildRoute,
} from '../lib/swarm-models.js';
import { loadHost } from './host-fixture.mjs';

const parent = { provider: 'p', model: 'expensive' },
  args = Object.freeze({ prompt: 'work' });
const slots = { scoutModel: ' p/cheap/scout ', workerModel: { get: () => 'worker' } };
const both = { agentOptions: {}, modelSelection: {} };

test('model defaults opt in per role and include aliases but never fork/verifier or arbitrary tools', () => {
  for (const [tool, expected] of [
    ['explore', 'p/cheap/scout'],
    ['scout', 'p/cheap/scout'],
    ['coder', 'worker'],
    ['worker', 'worker'],
    ['verifier', ''],
    ['fork', ''],
    ['other', ''],
  ])
    assert.equal(modelSlot(slots, 'subagent_' + tool), expected);
});
test('missing, blank, nil, numeric and object defaults are absent, not stringified', () => {
  for (const invalid of [undefined, null, '', '  ', 3, true, {}, ['model'], { get: () => 12 }])
    assert.equal(modelSlot({ scoutModel: invalid }, 'subagent_scout'), '');
});
test('shipped patch, runtime defaults and plugin schema agree on empty slots', async () => {
  const host = await loadHost();
  try {
    const patch = parse(await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8'), {
      customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: String }],
    });
    const config = patch[0].insert.find((r) => r.id === 'powerpack').config.swarm;
    for (const key of ['scoutModel', 'workerModel']) {
      assert.equal(config[key], '');
      assert.equal(DEFAULT_SWARM[key], '');
      assert.equal(host.plugin.Config({}).swarm[key].get(), '');
    }
  } finally {
    await host.dispose();
  }
});
test('untouched roles, services and unconfigured presets keep their original config and native tool entry', () => {
  const row = {
    id: 'tool-subagent-worker',
    name: '@deepseek-ai/dsh-tool-subagent',
    config: { provider: 'spawn', toolName: 'subagent_worker' },
  };
  for (const swarm of [{}, { scoutModel: 's' }, { workerModel: '   ' }]) {
    assert.equal(applyFeaturePolicy([row], {}, swarm, 'pp-delegate')[0], row);
    assert.equal(nativeModelConfig(row.config, swarm, both), row.config);
  }
  assert.equal(applyFeaturePolicy([row], {}, slots, 'stock')[0], row);
  assert.equal(
    applyFeaturePolicy([row], {}, slots, 'pp-delegate')[0].name,
    '@local/dsh-powerpack/swarm-model-tool',
  );
});
test('native scoped defaults retain role constraints and detect installed selection schema', () => {
  const base = { toolName: 'subagent_scout', provider: 'spawn', agentPreset: 'pp-review', maxDepth: 1 };
  assert.deepEqual(nativeModelConfig(base, slots, both), {
    ...base,
    agentOptions: { provider: 'p', model: 'cheap/scout' },
    modelSelection: true,
  });
  assert.deepEqual(nativeModelConfig(base, slots, { agentOptions: {}, modelSelectionSettings: {} }), {
    ...base,
    agentOptions: { provider: 'p', model: 'cheap/scout' },
    modelSelectionSettings: true,
  });
  assert.equal(nativeModelConfig(base, slots, {}), base);
  assert.deepEqual(base, {
    toolName: 'subagent_scout',
    provider: 'spawn',
    agentPreset: 'pp-review',
    maxDepth: 1,
  });
});
test('bare model uses parent provider; slash-containing model IDs are preserved exactly', () => {
  assert.deepEqual(requestedRoute('worker', args, parent), {
    source: 'role-default',
    provider: 'p',
    model: 'worker',
  });
  assert.deepEqual(requestedRoute('p/model/variant', args, parent), {
    source: 'role-default',
    provider: 'p',
    model: 'model/variant',
  });
  assert.deepEqual(args, { prompt: 'work' });
  assert.equal(requestedRoute('', args, parent), null);
});
test('explicit choice wins before default lookup; partial native input is not silently repaired', async () => {
  const arg = Object.freeze({ provider: 'other', model: 'large', reasoning_effort: 'high' });
  const route = requestedRoute('bad/', arg, parent);
  assert.deepEqual(route, { source: 'explicit', provider: 'other', model: 'large' });
  await checkDefault(route);
  assert.deepEqual(requestedRoute('p/cheap', { provider: 'other' }, parent), {
    source: 'role-default',
    provider: 'p',
    model: 'cheap',
  });
  assert.deepEqual(requestedRoute('p/cheap', { model: '' }, parent), {
    source: 'role-default',
    provider: 'p',
    model: 'cheap',
  });
  assert.deepEqual(requestedRoute('p/cheap', { reasoning_effort: 'high' }, parent), {
    source: 'role-default',
    provider: 'p',
    model: 'cheap',
  });
});
test('unlisted role default, unreadable catalog, missing parent/provider and unauthorized routes fail closed', async () => {
  const route = requestedRoute('p/missing', {}, parent);
  const llm = {
    listModels: async () => [{ id: 'other' }],
    resolveCallConfig: () => assert.fail('must not resolve this route'),
  };
  for (const [candidate, backend, allowed] of [
    [route, llm],
    [route, {}],
    [requestedRoute('solo', {}, null), llm],
    [requestedRoute('p/', {}, parent), llm],
    [route, llm, [{ provider: 'p', model: 'other' }]],
  ])
    await assert.rejects(
      checkDefault(candidate, backend, undefined, allowed),
      /not dispatched; no automatic parent-model retry/,
    );
});
test('route diagnostics are based on the actual child and never claim a requested route was used', () => {
  const route = requestedRoute('cheap', {}, parent);
  assert.deepEqual(verifyChildRoute(route, { provider: 'p', model: 'cheap' }), route);
  assert.throws(
    () => verifyChildRoute(route, parent),
    /child route p\/expensive does not match role-default p\/cheap/,
  );
  assert.throws(() => verifyChildRoute(route, null), /child route unknown/);
});
test('cancelled resolution propagates cancellation, without widening the route or re-dispatching', async () => {
  const controller = new AbortController(),
    reason = new Error('cancelled');
  const backend = {
    listModels: async () => {
      controller.abort(reason);
      return [{ id: 'cheap' }];
    },
    resolveCallConfig: () => assert.fail(),
  };
  await assert.rejects(
    checkDefault(requestedRoute('cheap', {}, parent), backend, controller.signal),
    (err) => err === reason,
  );
});

test('native rejection reports requested vs unknown actual route and redacts driver secrets', () => {
  const failure = nativeDefaultFailure(
    { provider: 'p', model: 'cheap' },
    'API_TOKEN=a-secret-do-not-log unavailable',
  );
  assert.match(
    failure.message,
    /requested p\/cheap; actual child route unknown; no automatic parent-model retry/,
  );
  assert.doesNotMatch(failure.message, /a-secret-do-not-log/);
});
