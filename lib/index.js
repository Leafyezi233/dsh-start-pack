import { AsyncLocalStorage } from 'node:async_hooks'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import z from '@deepseek-ai/schemastery'

export const name = 'powerpack'
export const Config = z.object({
  pinExploreSubagentReadonly: z.boolean().default(true).volatile(),
  auditRingSize: z.number().min(1).max(1000).step(1).default(200).volatile(),
})

const PRESET = '@deepseek-ai/dsh-agent-preset'
const BILI_NATIVE = 'billion-context'
const BILI_GATE = 'billion-context/dsh-compaction-gate'
const VERDICT = '__BILI_DSH_COMPACTION_VERDICT__'
const EXPLORE_PERSONA = 'You are a Powerpack read-only exploration agent. Gather evidence and report findings.'
const AUDIT_TYPES = ['denied', 'unavailable', 'cancelled', 'sandbox_corrupted', 'fs_guard']
const BASIC_COMPACTION = new Set(['@deepseek-ai/dsh-compaction-basic', '@deepseek-ai/dsh-command-compact'])
const SHELL_TOOLS = new Set(['bash', 'pwsh', 'bash_persistent', 'pwsh_persistent'])
const READONLY_PRESETS = new Set(['pp-review', 'readonly', 'read-only'])

function disableBasicCompaction(rows) {
  return rows.map(row => {
    if (BASIC_COMPACTION.has(row?.name)) return { ...row, disabled: true }
    if (row?.group && Array.isArray(row.config)) return { ...row, config: disableBasicCompaction(row.config) }
    return row
  })
}

async function waitForEntry(entry, ready, signal) {
  if (!entry || entry.disabled || ready()) return true
  try {
    // Imports and injected plugin starts are distinct Loader lifecycle phases.
    if (!entry.fiber && entry._initTask) await entry._initTask
    while (!signal.aborted && !ready() && entry.fiber?.state !== 2) {
      if (!entry.fiber) return false
      await new Promise(resolve => setTimeout(resolve, 25))
    }
    return !signal.aborted || ready()
  } catch {
    return false
  }
}

async function resolveCompaction(ctx, timeout) {
  const entries = [...(ctx.get('loader')?.entries?.() ?? [])]
  const native = entries.find(entry => entry.options.name === BILI_NATIVE)
  const gate = entries.find(entry => entry.options.name === BILI_GATE)
  const profile = ctx.get('profileContext')
  const active = () => globalThis[VERDICT] === 'active'
  if (native?.disabled) return 'native'
  if (!native && profile && !profile.startedBundles?.includes(BILI_NATIVE)) return 'native'

  const signal = AbortSignal.timeout(timeout)
  const wait = Promise.all([
    waitForEntry(native, active, signal),
    waitForEntry(gate, () => Boolean(ctx.get('biliBasicCompactionPolicy')), signal),
  ])
  const settled = await new Promise(resolve => {
    const onAbort = () => resolve(false)
    signal.addEventListener('abort', onAbort, { once: true })
    wait.then(results => {
      signal.removeEventListener('abort', onAbort)
      resolve(results.every(Boolean))
    })
  })
  if (!settled) return 'pending'
  return active() ? 'active' : 'native'
}

function auditType(event) {
  const { type, data } = event
  if (type === 'approval/decided') {
    if (data.outcome === 'rejected') return 'denied'
    if (data.outcome === 'unavailable' || data.outcome === 'cancelled') return data.outcome
  }
  if (type === 'tool/result') return toolAuditType(data.error?.code, data.meta?.sandbox, data.error?.reason)
}

function toolAuditType(code, sandbox, message, value, tool) {
  if (code === 'FS_NOT_OBSERVED' || code === 'FS_STALE_VERSION') return 'fs_guard'
  if (sandbox?.runnerFailed === true || (SHELL_TOOLS.has(tool) && value?.exitCode === 127
    && /^windows-acl-run:/m.test(value.stderr?.text ?? ''))
    || (code === 'SANDBOX_UNAVAILABLE' && message?.includes('Runner failure:'))) return 'sandbox_corrupted'
  if (sandbox?.denied === true || code === 'FS_SANDBOX_DENIED') return 'denied'
  if (code === 'SANDBOX_UNAVAILABLE') return 'unavailable'
}

const emptyCounts = () => Object.fromEntries(AUDIT_TYPES.map(type => [type, 0]))
const countSchema = z.object(Object.fromEntries(AUDIT_TYPES.map(type => [type, z.natural().required()])))
const projectionSchema = z.object({
  counts: countSchema.required(),
  explore: z.boolean().required(),
  inherited: z.natural().required(),
})

function installAudit(ctx, limit) {
  const events = []
  const keys = new Set()
  const trim = () => {
    while (events.length > limit()) keys.delete(events.shift().key)
  }
  const record = (type, sessionId, timestamp, id, tool) => {
    if (!type) return
    const key = JSON.stringify([sessionId, id, type])
    if (id != null && keys.has(key)) return
    events.push({ key, type, timestamp, ...(tool && { tool }) })
    keys.add(key)
    trim()
  }

  ctx.inject(['sessionProjections'], scope => {
    scope.sessionProjections.register({
      key: 'powerpackAudit',
      stateVersion: 1,
      stateSchema: { parse: projectionSchema },
      init: (_header, inherited) => ({ counts: emptyCounts(), explore: false, inherited }),
      apply(state, event) {
        if (event.seq < state.inherited) return state
        if (event.type === 'subagent/descriptor') {
          return { ...state, explore: event.data.persona === EXPLORE_PERSONA }
        }
        const type = auditType(event)
        return type ? { ...state, counts: { ...state.counts, [type]: state.counts[type] + 1 } } : state
      },
    })
  })
  ctx.on('session/event', (session, event) => {
    const type = auditType(event)
    const id = event.type === 'tool/result' ? event.data.message?.toolCallId : `event:${event.seq}`
    record(type, session.id, event.time, id)
  })
  ctx.on('tools/result', (exec, result) => {
    const type = toolAuditType(result.error?.info?.code, result.value?.sandbox ?? result.meta?.sandbox,
      result.error?.message, result.value, exec.name)
    record(type, exec.agent?.session.id, Date.now(), exec.callId, exec.name)
  })
  return () => {
    trim()
    const counts = emptyCounts()
    const recent = events.map(({ key, ...event }) => {
      counts[event.type]++
      return event
    }).reverse()
    return { counts, recent }
  }
}

function registerStatus(ctx, { Remote, TypertRemoteService }, snapshot) {
  const initializeRemote = []
  class PowerpackRemote extends TypertRemoteService {
    constructor() {
      super(ctx, 'powerpack')
      for (const initialize of initializeRemote) initialize.call(this)
    }

    status() {
      return snapshot()
    }
  }
  Remote('status')(PowerpackRemote.prototype.status, {
    kind: 'method',
    name: 'status',
    addInitializer: initialize => initializeRemote.push(initialize),
  })
  new PowerpackRemote()
}

function installReadonlyPin(ctx, pinExplore, setSandboxMode) {
  const invocation = new AsyncLocalStorage()
  ctx.on('tools/execute', (exec, next) => {
    if (exec.name !== 'subagent_explore') return next()
    return invocation.run(exec.agent?.session.id, next)
  })
  ctx.on('agent/created', ({ agent }) => {
    const { session } = agent
    const { parentSession, delegationDepth } = session.header
    if (!parentSession || !(delegationDepth > 0)) return
    const presetOf = (item) => item?.ctx.get('agentPresets')?.composedPreset(item.ctx)
      ?? item?.session.header.agentPreset
    const parent = ctx.get('agents')?.get(parentSession)
    const readonlyPreset = READONLY_PRESETS.has(presetOf(agent)) || READONLY_PRESETS.has(presetOf(parent))
    const explore = invocation.getStore() === parentSession
      || agent.ctx.get('sessionProjections')?.stateOf(session, 'powerpackAudit')?.explore === true
    if (!readonlyPreset && !(pinExplore() && explore)) return
    const sandboxPolicy = agent.ctx.get('sandboxPolicy')
    if (!sandboxPolicy) throw new Error('Powerpack cannot start a read-only child without sandboxPolicy')
    if (sandboxPolicy.overrideOf(session) !== 'read-only') setSandboxMode(session, 'read-only')
    if (sandboxPolicy.resolve({ session }).mode !== 'read-only') {
      throw new Error('Powerpack could not apply the read-only child sandbox')
    }
  })
}

export async function apply(ctx, config) {
  // Linked bundles use the running profile's native services and Cordis identity.
  const requireHost = createRequire(ctx.get('profileContext')?.installAnchor ?? import.meta.url)
  const load = name => import(pathToFileURL(requireHost.resolve(name)).href)
  const [{ setSandboxMode }, protocol] = await Promise.all([
    load('@deepseek-ai/dsh-sandbox-policy'),
    load('@deepseek-ai/dsh-typert-protocol'),
  ])
  const pinExplore = () => config.pinExploreSubagentReadonly.get()
  const audit = installAudit(ctx, () => config.auditRingSize.get())
  installReadonlyPin(ctx, pinExplore, setSandboxMode)

  let compaction = 'pending'
  ctx.on('internal/config', function (_raw, next) {
    const resolved = next()
    const entry = this?.entry?.options
    if (entry?.name !== PRESET || !Array.isArray(resolved?.plugins)) return resolved
    const active = compaction !== 'native' && globalThis[VERDICT] === 'active'
    if (!active && (compaction !== 'pending' || !entry.id?.startsWith('preset-pp-'))) return resolved
    return { ...resolved, plugins: disableBasicCompaction(resolved.plugins) }
  }, { global: true })

  // A delayed or failed upstream start must not leave both engines enabled.
  compaction = await resolveCompaction(ctx, 3000)
  ctx.provide('ppCompactionGate', Object.freeze({ owner: 'powerpack' }))
  registerStatus(ctx, protocol, async () => {
    const skills = ctx.get('skills')
    const snapshot = await skills?.snapshot()
    return {
      compaction: compaction === 'pending' && globalThis[VERDICT] === 'active' ? 'active' : compaction,
      skillCount: snapshot?.complete
        ? snapshot.skills.filter(skill => skill.provider === 'powerpack-bundled').length : null,
      pinExploreSubagentReadonly: pinExplore(),
      audit: audit(),
    }
  })
}
