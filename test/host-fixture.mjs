import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises'
import { createRequire, registerHooks } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const fixtures = {
  schemastery: `
    function schema(parse) {
      let defaultValue
      let wrapResult = false
      const run = value => {
        const result = value === undefined ? (defaultValue === undefined ? undefined : parse(defaultValue)) : parse(value)
        return wrapResult ? { get: () => result } : result
      }
      run.volatile = () => { wrapResult = true; return run }
      run.default = value => { defaultValue = value; return run }
      run.min = run.max = run.step = run.required = () => run
      return run
    }
    export default {
      union: values => schema(value => {
        if (!values.includes(value)) throw new TypeError("Expected an allowed value")
        return value
      }),
      boolean: () => schema(Boolean),
      string: () => schema(String),
      number: () => schema(Number),
      natural: () => schema(Number),
      object: fields => schema(input => Object.fromEntries(
        Object.entries(fields).map(([key, parse]) => [key, parse(input[key])]),
      )),
    }
  `,
  'dsh-sandbox-policy': `
    export function setSandboxMode(session, mode) {
      session.append('sandbox/mode', { mode })
    }
  `,
  'dsh-typert-protocol': `
    export class TypertRemoteService {
      constructor(ctx, key) { ctx.provide(key, this) }
    }
    export const Remote = () => (_method, context) => context.addInitializer(() => {})
  `,
}

export async function loadHost() {
  const root = await mkdtemp(join(tmpdir(), 'powerpack-host-unit-'))
  const anchor = join(root, 'package.json')
  try {
    for (const [module, source] of Object.entries(fixtures)) {
      const directory = join(root, 'node_modules', '@deepseek-ai', module)
      await mkdir(directory, { recursive: true })
      await writeFile(join(directory, 'package.json'), JSON.stringify({ exports: './index.mjs' }))
      await writeFile(join(directory, 'index.mjs'), source)
    }

    const hostFile = new URL('../lib/index.js', import.meta.url).href
    const requireFixture = createRequire(anchor)
    const hooks = registerHooks({
      resolve(specifier, context, next) {
        if (context.parentURL === hostFile && specifier === '@deepseek-ai/schemastery') {
          return next(pathToFileURL(requireFixture.resolve(specifier)).href, context)
        }
        return next(specifier, context)
      },
    })
    try {
      const plugin = await import(hostFile)
      return { plugin, anchor, dispose: () => rm(root, { recursive: true, force: true }) }
    } finally {
      hooks.deregister()
    }
  } catch (error) {
    await rm(root, { recursive: true, force: true })
    throw error
  }
}

export function createHost(anchor, options = {}) {
  const services = new Map()
  const listeners = new Map()
  const definitions = new Map()
  const ctx = {
    get: name => services.get(name),
    provide: (name, value) => services.set(name, value),
    on: (name, handler) => listeners.set(name, handler),
    inject: (names, setup) => setup(Object.fromEntries(names.map(name => [name, services.get(name)]))),
  }
  ctx.provide('sessionProjections', {
    register: definition => definitions.set(definition.key, definition),
    stateOf(session, name) {
      const definition = definitions.get(name)
      return session.events.reduce(definition.apply, definition.init(session.header, 0))
    },
  })
  ctx.provide('tools', { getAll: () => [] })
  ctx.provide('loader', { entries: () => options.entries ?? [] })
  ctx.provide('profileContext', { installAnchor: anchor, startedBundles: options.bundles ?? [] })
  ctx.provide('skills', {
    snapshot: () => ({ skills: [{ provider: 'powerpack-bundled' }, { provider: 'user' }], complete: true }),
  })
  return { ctx, listeners, definitions }
}

export function createAgent(ctx, header = {}) {
  const session = {
    id: header.id ?? 'child',
    header,
    events: [],
    append(type, data) {
      this.events.push({ type, data, seq: this.events.length, time: Date.now() })
    },
  }
  const getMode = session => session.events.findLast(event => event.type === 'sandbox/mode')?.data.mode
  ctx = {
    get(name) {
      if (name === 'sandboxPolicy') return {
        overrideOf: getMode,
        resolve: ({ session }) => ({ mode: getMode(session) ?? 'workspace-write' }),
      }
      return ctx.host.get(name)
    },
    host: ctx,
  }
  return { ctx, session }
}
