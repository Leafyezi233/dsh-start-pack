import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

export async function verifySideChatRpc(root, fromHost, cwd) {
  const gateway = root.get('typertGateway');
  const signal = AbortSignal.timeout(10000);
  const dispatch = (method, args, peer) => gateway.dispatchRpc(`powerpack/${method}`, { args }, signal, peer);
  if (typeof root.connection.createPeer !== 'function') {
    const denied = await dispatch('sidechatSessions', {}, root.connection.operator);
    assert.equal(denied.ok, false, 'A host without owner principals must fail closed');
    return 'unavailable without native owner principals';
  }

  const owner = root.connection.createPeer({ principal: { kind: 'owner' } });
  const { LlmAdapter } = await fromHost('@deepseek-ai/dsh-llm');
  const provider = `powerpack-sidechat-fixture-${randomUUID()}`;
  const prompt = 'Read the status of the main session.';
  const response = 'Deterministic read-only answer';
  class Fixture extends LlmAdapter {
    async *stream(options) {
      assert.ok(options.messages.some(message => message.role === 'user'
        && message.content.some(block => block.type === 'text' && block.text.includes(prompt))));
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text: response };
      yield { type: 'block-end', index: 0, block: { type: 'text', text: response } };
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

    const flattened = await dispatch('sidechatAsk', { targetSessionId: sessionId, prompt }, owner);
    assert.equal(flattened.ok, false);
    const before = main.agent.session.ownEvents().length;
    ({ sideSessionId } = await call('sidechatAsk', { request: { targetSessionId: sessionId, prompt } }));
    assert.match(sideSessionId, /^sidechat:/);
    const side = root.agents.get(sideSessionId);
    assert.equal(root.sandboxPolicy.resolve({ session: side.session }).mode, 'read-only');
    assert.equal(root.approval.effectivePolicy(side.session), 'never');
    let state;
    do {
      signal.throwIfAborted();
      state = await call('sidechatPoll', { request: { sideSessionId } });
      if (state.running) await delay(20, undefined, { signal });
    } while (state.running);
    assert.match(state.messages.find(message => message.role === 'assistant')?.text ?? '', /Deterministic read-only answer/);
    assert.equal(main.agent.session.ownEvents().length, before);
    assert.equal(await call('sidechatClose', { request: { sideSessionId } }), true);
    assert.equal(root.agents.get(sideSessionId), undefined);
    sideSessionId = undefined;
    return 'owner request unpacking, read-only reply, and disposal passed';
  } finally {
    try {
      if (sideSessionId) await dispatch('sidechatClose', { request: { sideSessionId } }, owner);
      await main?.dispose();
    } finally {
      unregister();
    }
  }
}
