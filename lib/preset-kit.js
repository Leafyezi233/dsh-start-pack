export const name = 'powerpack-preset-kit';
export const inject = ['tools', 'systemPrompt', 'ppRuntime'];

const TRANSPORT = 'run_code';
const activeFilters = new WeakMap();

function matches(name, names = [], prefixes = []) {
  return names.includes(name) || prefixes.some((prefix) => name.startsWith(prefix));
}

function unknownTool(error) {
  return /names unknown (global|inherited) tool/u.test(String(error.message));
}

export function listPresetTools(tools, scope) {
  if (typeof tools.schemas === 'function') return tools.schemas(scope);
  const entries = tools.getAll(scope);
  if (!entries.some(({ name }) => name === TRANSPORT)) return entries;
  // The newer registry exposes only run_code as a PTC root entry. Read the
  // bindings selected for this scope, which is the capability catalog.
  const root = tools.selectRoot?.(scope);
  if (typeof root?.bindings !== 'function') {
    throw new Error('Powerpack cannot inspect the selected PTC tool registry');
  }
  return [...entries, ...root.bindings(scope)];
}

function restrictVisible(tools, kind, names) {
  if (kind === 'deny' && names.length === 0) return () => {};
  try {
    return tools.restrict({ [kind]: names });
  } catch (error) {
    // A name may vanish during initial assembly, or belong to the Agent itself.
    if (!unknownTool(error)) throw error;
  }
  const disposers = [];
  const allow = [];
  try {
    for (const name of names) {
      try {
        const dispose = tools.restrict({ [kind]: [name] });
        if (kind === 'allow') {
          dispose();
          allow.push(name);
        } else {
          disposers.push(dispose);
        }
      } catch (error) {
        if (!unknownTool(error)) throw error;
      }
    }
    if (kind === 'allow') return tools.restrict({ allow });
  } catch (error) {
    for (const dispose of disposers) dispose();
    throw error;
  }
  return () => {
    for (const dispose of disposers) dispose();
  };
}

function isDelegated(agent) {
  return agent?.session?.header?.delegationDepth > 0;
}

export function apply(ctx, config) {
  const { preset, section, denyGuard, catalogFilter, stripPluginMessages } = config;
  if (typeof section !== 'string' || /\{\{(?!model\}\})/u.test(section)) {
    throw new TypeError('Powerpack static section accepts only the {{model}} placeholder');
  }
  ctx.systemPrompt.section({ name: 'powerpack:contract', order: 850, text: section });
  const runtime = ctx.get('ppRuntime');
  if (typeof runtime?.guard === 'function' && !runtime.capability?.('nativeToolGuard')) ctx.tools.guard(exec => runtime.guard(exec, preset));

  const allowFor = (agent, allow) => {
    if (!allow) return allow;
    if (agent?.session?.id?.startsWith('sidechat:')) return allow.filter(name => ['read','read_image','glob','grep','skill'].includes(name));
    if (allow.includes('swarm_board') && preset === 'pp-review' && !runtime?.isBoardChild?.(agent)) return allow.filter(name=>name!=='swarm_board');
    return allow;
  };
  if (denyGuard) {
    const { allow, delegatedAllow, deny, denyPrefixes, readonlyTransport, label = 'powerpack-guard' } = denyGuard;
    ctx.tools.guard(({ name, agent, arguments: args }) => {
      if (name === TRANSPORT) {
        if (!readonlyTransport) return;
        const policy = agent?.ctx.get('sandboxPolicy')?.resolve({ session: agent.session });
        if (policy?.mode !== 'read-only' || args?.sandbox_permissions !== undefined) {
          return `${label}: run_code requires /permission read-only or readonly-batch and forbids escalation`;
        }
        return;
      }
      const allowed = allowFor(agent, isDelegated(agent) ? delegatedAllow ?? allow : allow);
      if (matches(name, deny, denyPrefixes) || (allowed && !allowed.includes(name))) {
        return `${label}: ${name} is disabled in ${preset}`;
      }
    });
  }

  if (catalogFilter) {
    const { deny, denyPrefixes, includePresetTools = false } = catalogFilter;
    const restrictions = new Map();
    const forget = (id) => {
      restrictions.get(id)?.();
    };
    const attach = (agent) => {
      if (restrictions.has(agent.id)) return;
      // A blank session may switch presets. Clear its old mask before using
      // the new scope's catalog, regardless of event listener ordering.
      activeFilters.get(agent)?.();
      const tools = agent.ctx.tools;
      const allow = allowFor(agent, (isDelegated(agent) ? denyGuard?.delegatedAllow : undefined) ?? catalogFilter.allow);
      const visible = listPresetTools(tools, agent).filter(({ name }) => name !== TRANSPORT);
      const globals = allow && !includePresetTools && typeof tools.schemas !== 'function'
        ? new Map(listPresetTools(ctx.tools).map((tool) => [tool.name, tool])) : undefined;
      const shouldDeny = (name) => matches(name, deny, denyPrefixes);
      const kind = allow ? 'allow' : 'deny';
      const selected = visible.filter((tool) => {
        const { name } = tool;
        if (!allow) return shouldDeny(name);
        if (shouldDeny(name)) return false;
        if (allow.includes(name)) return true;
        // Preset-defined tools remain available in host-whitelist mode.
        if (includePresetTools) return false;
        return globals ? globals.get(name) !== tool : ctx.tools.get(name) !== tools.get(name, agent);
      });
      const names = selected.map(({ name }) => name);
      // Some native inclusions expose a named capability only after route
      // readiness resolves. Let restrict() validate those declared names.
      if (allow && typeof tools.schemas !== 'function') names.push(...allow.filter((name) =>
        name !== TRANSPORT && !shouldDeny(name) && !names.includes(name)));
      const dispose = restrictVisible(tools, kind, names);
      const release = () => {
        restrictions.delete(agent.id);
        activeFilters.delete(agent);
        dispose();
      };
      restrictions.set(agent.id, release);
      activeFilters.set(agent, release);
    };
    ctx.on('agent/created', ({ agent }) => { attach(agent); });
    ctx.on('agent/disposed', ({ agent }) => { forget(agent.id); });
    ctx.on('agent-preset/selected', (id, selected) => {
      if (selected !== preset) {
        forget(id);
      } else {
        const agent = ctx.get('agents')?.get(id);
        if (agent) attach(agent);
      }
    });
    ctx.effect(() => () => {
      for (const id of restrictions.keys()) forget(id);
    });
  }

  if (stripPluginMessages) {
    ctx.on('agent/pre-step', async (_input, next) => {
      const decision = await next();
      if (decision.kind === 'reject') return decision;
      const messages = decision.messages.filter(({ source }) => source?.kind !== 'plugin');
      return messages.length === decision.messages.length ? decision : { ...decision, messages };
    }, { prepend: true });
  }
}
