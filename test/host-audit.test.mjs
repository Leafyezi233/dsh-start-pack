import assert from 'node:assert/strict'
import test from 'node:test'
import { createAgent, createHost, loadHost } from './host-fixture.mjs'

const fixture = await loadHost()
test.after(fixture.dispose)
const { plugin, anchor } = fixture

test('read-only pin is monotone and isolated to the originating explore call and review children', async () => {
  const { ctx, listeners } = createHost(anchor)
  await plugin.apply(ctx, plugin.Config({}))
  const created = listeners.get('agent/created')
  const execute = listeners.get('tools/execute')
  const parent = createAgent(ctx, { id: 'parent' })
  const explore = createAgent(ctx, { id: 'explore', parentSession: 'parent', delegationDepth: 1, agentPreset: 'pp-delegate' })
  const worker = createAgent(ctx, { id: 'worker', parentSession: 'parent', delegationDepth: 1, agentPreset: 'pp-delegate' })
  const review = createAgent(ctx, { id: 'review', parentSession: 'parent', delegationDepth: 1, agentPreset: 'pp-review' })
  const newAgent = agent => Promise.resolve().then(() => created({ agent }))
  await Promise.all([
    execute({ name: 'subagent_explore', agent: parent }, () => newAgent(explore)),
    execute({ name: 'subagent_worker', agent: parent }, () => newAgent(worker)),
    newAgent(review),
    newAgent(parent),
  ])
  const mode = agent => agent.ctx.get('sandboxPolicy').resolve({ session: agent.session }).mode
  assert.equal(mode(explore), 'read-only')
  assert.equal(mode(review), 'read-only')
  assert.equal(mode(worker), 'workspace-write')
  assert.equal(mode(parent), 'workspace-write')
  await created({ agent: explore })
  assert.equal(explore.session.events.length, 1)
})

test('continuable explore keeps its read-only scope and an unavailable native policy aborts creation', async () => {
  const { ctx, listeners } = createHost(anchor)
  await plugin.apply(ctx, plugin.Config({}))
  const explore = createAgent(ctx, { parentSession: 'parent', delegationDepth: 1, agentPreset: 'pp-build' })
  explore.session.append('subagent/descriptor', {
    persona: 'You are a Powerpack read-only exploration agent. Gather evidence and report findings.',
  })
  const created = listeners.get('agent/created')
  await created({ agent: explore })
  assert.equal(explore.session.events.at(-1).data.mode, 'read-only')
  const get = explore.ctx.get.bind(explore.ctx)
  explore.ctx.get = name => name === 'sandboxPolicy' ? undefined : get(name)
  await assert.rejects(() => created({ agent: explore }), /without sandboxPolicy/)
})

test('audit compacts live and committed duplicates, bounds recent events, and omits private fields', async () => {
  const { ctx, listeners, definitions } = createHost(anchor)
  await plugin.apply(ctx, plugin.Config({ auditRingSize: 3 }))
  const agent = createAgent(ctx, { id: 'private-id' })
  const onResult = listeners.get('tools/result')
  const onEvent = listeners.get('session/event')
  onEvent(agent.session, { type: 'approval/decided', data: { outcome: 'cancelled' }, seq: 1, time: 1 })
  onResult({ name: 'edit', callId: 1, agent }, { error: { info: { code: 'FS_NOT_OBSERVED' } } })
  const event = {
    type: 'tool/result',
    data: { message: { toolCallId: 1 }, error: { code: 'FS_NOT_OBSERVED' } },
    seq: 2,
    time: 2,
  }
  onEvent(agent.session, event)
  onResult({ name: 'pwsh', callId: 2, agent }, {
    error: { info: { code: 'SANDBOX_UNAVAILABLE' }, message: 'Runner failure: the private stderr' },
  })
  onEvent(agent.session, { type: 'approval/decided', data: { outcome: 'unavailable' }, seq: 3, time: 3 })

  const result = await ctx.get('powerpack').status()
  assert.equal(result.skillCount, 1)
  assert.deepEqual(result.audit.counts, {
    denied: 0, unavailable: 1, cancelled: 0, sandbox_corrupted: 1, fs_guard: 1,
  })
  assert.deepEqual(result.audit.recent.map(item => item.type), ['unavailable', 'sandbox_corrupted', 'fs_guard'])
  assert.doesNotMatch(JSON.stringify(result), /private/)
  const projection = definitions.get('powerpackAudit')
  const state = projection.apply(projection.init(agent.session.header, 0), event)
  assert.equal(state.counts.fs_guard, 1)
})
