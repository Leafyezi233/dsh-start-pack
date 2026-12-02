import assert from 'node:assert/strict'
import test from 'node:test'
import { setTimeout } from 'node:timers/promises'
import { createHost, loadHost } from './host-fixture.mjs'

const fixture = await loadHost()
test.after(fixture.dispose)
const { plugin, anchor } = fixture
const verdictKey = '__BILI_DSH_COMPACTION_VERDICT__'
test.afterEach(() => delete globalThis[verdictKey])

const preset = {
  id: 'pp-build',
  plugins: [
    { name: '@deepseek-ai/dsh-tool-fs' },
    { id: 'compaction', group: true, config: [
      { name: '@deepseek-ai/dsh-compaction-basic' },
      { name: '@deepseek-ai/dsh-command-compact' },
      { name: '@deepseek-ai/dsh-compaction-tool-result-pruner' },
    ] },
  ],
}

function runConfig(listeners) {
  return listeners.get('internal/config').call({
    entry: { options: { id: 'preset-pp-build', name: '@deepseek-ai/dsh-agent-preset' } },
  }, preset, () => preset)
}

test('absent integration disables native compression even with a stale global verdict', async () => {
  const { ctx, listeners } = createHost(anchor)
  globalThis[verdictKey] = 'active'
  await plugin.apply(ctx, plugin.Config({}))
  assert.ok(ctx.get('ppCompactionGate'))
  assert.deepEqual(runConfig(listeners).plugins[1].config.map(row => row.disabled), [true, true, undefined])
  assert.equal((await ctx.get('powerpack').status()).compaction, 'billion-required')
})

test('upstream gate can become ready before the compactor verdict without racing preset startup', async () => {
  const native = { options: { name: 'billion-context' }, fiber: { state: 1 } }
  const gate = { options: { name: 'billion-context/dsh-compaction-gate' }, fiber: { state: 2 } }
  const { ctx, listeners } = createHost(anchor, { entries: [native, gate], bundles: ['billion-context'] })
  ctx.provide('biliBasicCompactionPolicy', { owner: 'billion-context' })
  const startup = plugin.apply(ctx, plugin.Config({}))
  await setTimeout(35)
  assert.equal(ctx.get('ppCompactionGate'), undefined)
  globalThis[verdictKey] = 'active'
  await startup

  const resolved = runConfig(listeners)
  assert.deepEqual(resolved.plugins[1].config.map(row => row.disabled), [true, true, undefined])
  assert.equal(resolved.plugins[0], preset.plugins[0])
  assert.equal(preset.plugins[1].config[0].disabled, undefined)
  assert.equal((await ctx.get('powerpack').status()).compaction, 'active')
})

test('active verdict arriving before upstream hook still waits for hook registration', async () => {
  const native = { options: { name: 'billion-context' }, fiber: { state: 2 } }
  const gate = { options: { name: 'billion-context/dsh-compaction-gate' }, fiber: { state: 1 } }
  const { ctx } = createHost(anchor, { entries: [native, gate], bundles: ['billion-context'] })
  globalThis[verdictKey] = 'active'
  const startup = plugin.apply(ctx, plugin.Config({}))
  await setTimeout(35)
  assert.equal(ctx.get('ppCompactionGate'), undefined)
  ctx.provide('biliBasicCompactionPolicy', { owner: 'billion-context' })
  await startup
  assert.ok(ctx.get('ppCompactionGate'))
})

test('disabled or completed-but-inactive compressor requires explicit fallback', async () => {
  for (const status of [{ disabled: true }, { fiber: { state: 2 } }]) {
    const native = { options: { name: 'billion-context' }, ...status }
    const { ctx, listeners } = createHost(anchor, { entries: [native], bundles: ['billion-context'] })
    await plugin.apply(ctx, plugin.Config({}))
    assert.ok(ctx.get('ppCompactionGate'))
    assert.deepEqual(runConfig(listeners).plugins[1].config.map(row => row.disabled), [true, true, undefined])
  }
})

test('explicit fallback retains native compaction when absent',async()=>{
  const {ctx,listeners}=createHost(anchor)
  await plugin.apply(ctx,plugin.Config({compaction:{fallbackToNative:true}}))
  assert.deepEqual(runConfig(listeners).plugins[1].config.map(row=>row.disabled),[undefined,undefined,undefined])
  assert.equal((await ctx.get('powerpack').status()).compaction,'native')
})
