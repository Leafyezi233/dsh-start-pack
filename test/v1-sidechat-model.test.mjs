import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate as tick } from 'node:timers/promises';
import { createNativeSideChat } from '../lib/sidechat-host.js';

const owner = { peer: { principal: { kind: 'owner' } } };
const first = { provider: 'default', model: 'first' };
const alternate = { provider: 'proxy:fixture', model: 'family/model:v2' };

function fixture({ allowLegacy = false, host = '127.0.0.1', withLlm = true } = {}) {
  let route = first;
  const main = {
    session: { id: 'main', header: { cwd: '/fixture' }, events: [] },
    ctx: { get: name => name === 'sessionProjections' ? { stateOf: () => ({ pending: route }) } : undefined },
  };
  const created = [], disposed = [], used = [];
  const ctx = {
    on: () => () => {},
    get: name => services[name],
  };
  const services = {
    llm: withLlm ? {
      listProviders: () => [{ id: first.provider, name: 'Default' }, { id: alternate.provider, name: 'Proxy' },
        { id: 'broken', name: 'Broken' }, { id: 'empty', name: 'Empty' }],
      listModels: async provider => {
        if (provider === 'broken') throw new Error('offline provider fixture');
        if (provider === 'empty') return [];
        return [{ id: provider === first.provider ? first.model : alternate.model, name: 'Available' }];
      },
    } : undefined,
    webServer: { host },
    agentPresets: { mount: async () => {} },
    agents: {
      async create(options) {
        created.push(options);
        let mode = 'workspace-write', approval = 'ask';
        const session = { id: options.sessionId, header: { cwd: '/fixture' }, events: [] };
        const services = {
          sandboxPolicy: { resolve: () => ({ mode }), overrideOf: () => mode },
          approval: { effectivePolicy: () => approval },
          permissionPresets: { set() { mode = 'read-only'; approval = 'never'; } },
        };
        const agent = {
          session, ctx: { get: service => services[service] },
          async followup() {
            assert.equal(mode, 'read-only');
            assert.equal(approval, 'never');
            used.push(options.agentOptions);
            session.events.push({ seq: session.events.length + 1, type: 'assistant/message',
              data: { message: { content: [{ type: 'text', text: 'fixture answer' }] } } });
          },
          async whenIdle() {},
        };
        await options.setup(agent.ctx);
        return { agent, async dispose() { disposed.push(session.id); } };
      },
    },
  };
  const runtime = {
    feature: () => true,
    agentOf: id => id === 'main' ? main : undefined, mainAgents: () => [main],
    statusFor: () => ({ preset: 'pp-build', swarm: { leases: [] } }),
  };
  return {
    side: createNativeSideChat(ctx, runtime, {
      setSandboxMode: () => assert.fail('native readonly-batch should apply the mode'),
      createUserMessage: value => value, allowLegacy: () => allowLegacy,
    }),
    main, created, disposed, used,
    switchMain(next) { route = next; },
  };
}

test('model catalog shares SideChat authorization and isolates unavailable providers', async t => {
  const f = fixture();
  t.after(() => f.side.dispose());
  assert.throws(() => f.side.models({}), /authenticated owner/);
  assert.throws(() => f.side.models({ peer: { principal: { kind: 'agent' } } }), /authenticated owner/);
  assert.deepEqual(await f.side.models(owner), { groups: [
    { id: first.provider, name: 'Default', models: [{ id: first.model, name: 'Available' }] },
    { id: alternate.provider, name: 'Proxy', models: [{ id: alternate.model, name: 'Available' }] },
  ] });
  const remote = fixture({ allowLegacy: true, host: '0.0.0.0' });
  t.after(() => remote.side.dispose());
  assert.throws(() => remote.side.models({}), /loopback/);
  assert.equal((await remote.side.models(owner)).groups.length, 2);
  const local = fixture({ allowLegacy: true });
  t.after(() => local.side.dispose());
  assert.equal((await local.side.models({})).groups.length, 2);
});

test('explicit SideChat uses its registered route independently and cannot be rebound', async t => {
  const f = fixture();
  t.after(() => f.side.dispose());
  const ask = options => f.side.ask(owner, { targetSessionId: 'main', prompt: 'question', ...options });
  assert.deepEqual((await f.side.list(owner))[0].route, first);
  for (const modelSelection of [{ provider: 'forged', model: 'fake' }, { ...alternate, model: 'fake' }, { model: 'only' }])
    await assert.rejects(ask({ modelSelection }), /Selected SideChat model is unavailable/);
  assert.equal(f.created.length, 0);
  const { sideSessionId } = await ask({ modelSelection: alternate });
  await tick();
  await assert.rejects(ask({ sideSessionId, modelSelection: first }), /sidechat model mismatch/);
  await assert.rejects(ask({ sideSessionId }), /sidechat model mismatch/);
  f.switchMain({ provider: first.provider, model: 'changed' });
  assert.equal((await ask({ sideSessionId, modelSelection: alternate })).sideSessionId, sideSessionId);
  await tick();
  assert.deepEqual(f.used, [alternate, alternate]);
  assert.equal(f.created.length, 1);
  assert.equal(f.main.session.events.length, 0);
});

test('follow-main creates a fresh readonly sidecar after a route change', async t => {
  const f = fixture({ withLlm: false });
  t.after(() => f.side.dispose());
  const ask = options => f.side.ask(owner, { targetSessionId: 'main', prompt: 'question', ...options });
  await assert.rejects(ask({ modelSelection: alternate }), /unavailable/);
  const old = await ask();
  await tick();
  f.switchMain(alternate);
  const reset = await f.side.resolve(owner, { targetSessionId: 'main' });
  assert.equal(reset.reason, 'model-changed');
  assert.equal(reset.sideSessionId, null);
  await assert.rejects(ask({ sideSessionId: old.sideSessionId }), /unknown sidechat/);
  const next = await ask({ sideSessionId: null, modelSelection: null });
  await tick();
  assert.notEqual(next.sideSessionId, old.sideSessionId);
  assert.deepEqual(f.disposed, [old.sideSessionId]);
  assert.equal((await f.side.poll(owner, { sideSessionId: next.sideSessionId })).messages.length, 2);
  assert.deepEqual(f.used, [first, alternate]);
  await assert.rejects(ask({ modelSelection: alternate }), /model mismatch/);
  await f.side.reset(owner, {targetSessionId:'main',sideSessionId:next.sideSessionId,requestId:next.requestId});
  assert.notEqual((await ask({ modelSelection: alternate })).sideSessionId,next.sideSessionId);
});
