import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export async function verifySideChatRpc(root, fromHost, cwd) {
  const gateway = root.get('typertGateway');
  const signal = AbortSignal.timeout(25000);
  const dispatch = (method, args, peer) => gateway.dispatchRpc(`powerpack/${method}`, { args }, signal, peer);
  if (typeof root.connection.createPeer !== 'function') {
    const denied = await dispatch('sidechatSessions', {}, root.connection.operator);
    assert.equal(denied.ok, false, 'A host without owner principals must fail closed');
    return 'unavailable without native owner principals';
  }

  const owner = root.connection.createPeer({ principal: { kind: 'owner' } });
  const { LlmAdapter } = await fromHost('@deepseek-ai/dsh-llm');
  const provider = `powerpack-sidechat-fixture-${randomUUID()}`;
  const prompt = ['Read the status of the main session.', 'Check what changed.', 'Test an offline failure.', 'Retry after the failed turn.'];
  const response = 'Deterministic read-only answer';
  const observations = [];
  const fixtureSecret = 'fixture-sensitive-message';
  class Fixture extends LlmAdapter {
    async *stream(options) {
      const current = options.messages.filter(message => message.role === 'user').flatMap(message => message.content)
        .findLast(block => block.type === 'text' && block.text.includes('User question: '))?.text.trimEnd();
      assert.ok(current, 'expected the current SideChat prompt and observation');
      const number = prompt.findIndex(question => current.endsWith('User question: ' + question));
      assert.notEqual(number, -1, 'fixture received an unexpected prompt');
      observations[number] = current.split('\n').slice(1, -1).join('\n');
      if (number === 2) throw new Error(fixtureSecret);
      const answer = response + ' ' + number;
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text: answer };
      yield { type: 'block-end', index: 0, block: { type: 'text', text: answer } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }
  const unregister = root.llm.registerAdapter([provider], new Fixture());
  const sessionId = randomUUID();
  let main;
  let sideSessionId;
  const call = async (method, args = {}) => {
    const result = await dispatch(method, args, owner);
    assert.equal(result.ok, true, JSON.stringify(result.error));
    return result.value;
  };
  try {
    main = await root.agents.create({
      sessionId,
      meta: { cwd, agentPreset: 'pp-build' },
      agentOptions: { provider, model: 'fixture' },
      setup: ctx => root.agentPresets.mount(ctx, 'pp-build').then(() => undefined),
    });
    assert.ok((await call('sidechatSessions')).some(row => row.id === sessionId));

    const flattened = await dispatch('sidechatAsk', { targetSessionId: sessionId, prompt: prompt[0] }, owner);
    assert.equal(flattened.ok, false);
    const before = structuredClone(main.agent.session.ownEvents());
    const ask = (index) => call('sidechatAsk', { request: {
      targetSessionId: sessionId, ...(sideSessionId && { sideSessionId }), prompt: prompt[index],
    } });
    const settle = async () => {
      let state;
      do {
        signal.throwIfAborted();
        state = await call('sidechatPoll', { request: { sideSessionId } });
        if (state.running) await delay(20, undefined, { signal });
      } while (state.running);
      return state;
    };
    ({ sideSessionId } = await ask(0));
    assert.match(sideSessionId, /^sidechat:/);
    const side = root.agents.get(sideSessionId);
    assert.equal(root.sandboxPolicy.resolve({ session: side.session }).mode, 'read-only');
    assert.equal(root.approval.effectivePolicy(side.session), 'never');
    let state = await settle();
    assert.equal(state.messages.filter(message => message.role === 'assistant').at(-1)?.text.trim(), response + ' 0', JSON.stringify({ state, observations }));
    assert.equal(JSON.parse(observations[0]).sessionId, sessionId);

    root.get('ppRuntime').audit.record(sessionId, 'scope_conflict', 'edit');
    assert.equal((await ask(1)).sideSessionId, sideSessionId);
    state = await settle();
    assert.equal(state.messages.filter(message => message.role === 'assistant').at(-1)?.text.trim(), response + ' 1');
    assert.equal(typeof JSON.parse(observations[1]).deltaFromSeq, 'number');
    assert.equal(JSON.parse(observations[1]).recentAudit[0].type, 'scope_conflict');

    root.get('ppRuntime').audit.record(sessionId, 'scope_conflict', 'write');
    await ask(2);
    state = await settle();
    assert.equal(state.messages.at(-1).role, 'error', 'native model failure must not look like an empty success');
    assert.doesNotMatch(JSON.stringify(state), new RegExp(fixtureSecret));
    await ask(3);
    state = await settle();
    assert.equal(state.messages.filter(message => message.role === 'assistant').at(-1)?.text.trim(), response + ' 3');
    assert.equal(JSON.parse(observations[2]).recentAudit[0].tool, 'write');
    assert.equal(observations[3], observations[2], 'failed turn must not consume the delta');
    assert.deepEqual(main.agent.session.ownEvents(), before, 'SideChat mutated main session history');
    assert.equal(await call('sidechatClose', { request: { sideSessionId } }), true);
    assert.equal(root.agents.get(sideSessionId), undefined);
    sideSessionId = undefined;
    return 'owner-only two-turn delta, sanitized failure/retry, unchanged main history and disposal passed';
  } finally {
    try {
      if (sideSessionId) await dispatch('sidechatClose', { request: { sideSessionId } }, owner);
      await main?.dispose();
    } finally {
      unregister();
      await owner.dispose();
    }
  }
}
