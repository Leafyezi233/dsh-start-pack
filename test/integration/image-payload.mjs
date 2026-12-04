import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export async function verifyImagePayloadRecovery(root, fromHost, cwd) {
  const { LlmAdapter, createUserMessage } = await fromHost('@deepseek-ai/dsh-llm');
  const { installModelSelection } = await fromHost('@deepseek-ai/dsh-agent');
  const provider = 'powerpack-image-' + randomUUID();
  const model = { current: { provider, model: 'original' }, assembled: undefined };
  const inputs = [];
  const turns = ['Use five fixture images.', 'Continue with the same route.', 'Continue with the reduced route.'];
  class Fixture extends LlmAdapter {
    // Modern native compaction checks the target route's advertised capacity
    // before permitting a model switch, even with this tiny scripted history.
    async resolveModel(provider, id) {
      return { provider, id, name: id, context: { contextWindow: 256000 } };
    }
    async *stream({ model, messages }) {
      const blocks = messages.flatMap(({ content }) => content);
      const images = blocks.filter(block => block.type === 'image' && !block.offloaded);
      if (blocks.some(block => block.type === 'text' && turns.includes(block.text))) inputs.push([model, images.length]);
      if (model === 'reduced' && images.length) {
        yield { type: 'finish', reason: { kind: 'error',
          failure: { code: 'INVALID_REQUEST', status: 413, message: 'request body too large' } } };
        return;
      }
      const text = 'Native image recovery fixture';
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text };
      yield { type: 'block-end', index: 0, block: { type: 'text', text } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }
  const unregister = root.llm.registerAdapter([provider], new Fixture());
  const attachments = root.get('attachments');
  let handle;
  try {
    const data = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMwaj/1HwAE9QKDQZwlIAAAAABJRU5ErkJggg==', 'base64');
    const image = await attachments.saveImage({ data, mediaType: 'image/png', name: 'fixture.png' });
    handle = await root.agents.create({
      sessionId: randomUUID(),
      meta: { cwd, agentPreset: 'pp-brief' },
      agentOptions: model.current,
      setup: async context => {
        await root.agentPresets.mount(context, 'pp-brief');
        installModelSelection(context, model);
      },
    });
    const { agent } = handle;
    const { session } = agent;
    async function turn(content) {
      await agent.followup(createUserMessage({ source: { kind: 'user' }, content }));
      await agent.whenIdle();
    }
    await turn([{ type: 'text', text: turns[0] },
      ...Array.from({ length: 5 }, () => ({ type: 'image', attachment: image }))]);
    await turn([{ type: 'text', text: turns[1] }]);
    assert.deepEqual(inputs, [['original', 5], ['original', 5]]);
    model.current = { provider, model: 'reduced' };
    session.append('model/selection', model.current);
    await turn([{ type: 'text', text: turns[2] }]);
    assert.deepEqual(inputs.slice(2), [['reduced', 2], ['reduced', 1], ['reduced', 0]]);
    const offloads = session.ownEvents().filter(event => event.type === 'image/offload');
    assert.deepEqual(offloads.map(event => event.data.targets[0].imageIndexes), [[0, 1, 2], [3], [4]]);
    const audit = root.get('ppRuntime').audit.forSession(session.id);
    assert.deepEqual(audit.slice(0, 3).map(event => [event.type, event.offloaded, event.kept]), [
      ['image_offload_recovery', 1, 0], ['image_offload_recovery', 1, 1], ['image_offload_switch', 3, 2],
    ]);
    assert.ok(await attachments.readImage(image), 'The image must still be readable after offloading');
  } finally {
    await handle?.dispose();
    unregister();
  }
}
