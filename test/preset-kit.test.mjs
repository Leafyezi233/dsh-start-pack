import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import YAML from 'yaml';
import { apply, listPresetTools } from '../lib/preset-kit.js';

import { definitions, presetNames } from '../scripts/sync-presets.mjs';

const definitionId = (preset) => preset.slice(3);

function fixture() {
  const host = new Map(['acp_status', 'comfyui_image', 'team_new', 'web_fetch', 'read']
    .map((name) => [name, { name }]));
  const local = new Map(['bash', 'edit', 'read', 'run_code', 'skill']
    .map((name) => [name, { name }]));
  const active = new Set();
  const attempts = [];
  const ownOnly = new Set(['run_code']);
  const agent = {
    id: 'example-agent',
    ctx: {
      tools: {
        get(name) {
          if (!ownOnly.has(name) && [...active].some((mask) =>
            mask.deny?.includes(name) || (mask.allow && !mask.allow.includes(name)))) return;
          return local.get(name) ?? host.get(name);
        },
        schemas() {
          return [...new Set([...host.keys(), ...local.keys()])]
            .flatMap((name) => this.get(name) ?? []);
        },
        restrict(filter) {
          attempts.push(filter);
          for (const name of [...(filter.allow ?? []), ...(filter.deny ?? [])]) {
            if (ownOnly.has(name) || (!host.has(name) && !local.has(name))) {
              throw new Error('tools.restrict() names unknown global tool');
            }
          }
          active.add(filter);
          return () => active.delete(filter);
        },
      },
    },
  };
  const makeContext = () => {
    const handlers = new Map();
    const guards = [];
    const sections = [];
    const effects = [];
    const ctx = {
      tools: { get: (name) => host.get(name), guard: (check) => guards.push(check) },
      systemPrompt: { section: (section) => sections.push(section) },
      on: (name, handler, options) => handlers.set(name, { handler, options }),
      get: (name) => name === 'agents' ? new Map([[agent.id, agent]]) : undefined,
      effect: (start) => effects.push(start()),
    };
    return { ctx, handlers, guards, sections, dispose: () => effects.forEach((dispose) => dispose()) };
  };
  return { agent, host, local, ownOnly, active, attempts, makeContext };
}

test('host allowlist preserves preset tools and masks late host registrations', () => {
  const { agent, host, attempts, makeContext } = fixture();
  const { ctx, handlers, sections } = makeContext();
  const section = 'Read first. Model: {{model}}.';
  apply(ctx, {
    preset: 'pp-brief',
    section,
    catalogFilter: { allow: ['acp_status', 'compress'] },
  });
  const created = handlers.get('agent/created').handler;
  created({ agent });
  created({ agent });
  host.set('comfyui_late', { name: 'comfyui_late' });
  assert.equal(attempts.length, 1);
  assert.deepEqual(sections, [{ name: 'powerpack:contract', order: 850, text: section }]);
  assert.deepEqual(agent.ctx.tools.schemas().map(({ name }) => name),
    ['acp_status', 'read', 'bash', 'edit', 'run_code', 'skill']);
  handlers.get('agent/disposed').handler({ agent });
  assert.ok(agent.ctx.tools.get('comfyui_image'));
});

test('unknown and agent-owned names do not drop valid restrictions', () => {
  const { agent, ownOnly, attempts, makeContext } = fixture();
  ownOnly.add('bash');
  const { ctx, handlers } = makeContext();
  apply(ctx, {
    preset: 'example',
    section: 'Do work.',
    catalogFilter: { deny: ['bash', 'missing_tool'], denyPrefixes: ['comfyui_'] },
  });
  handlers.get('agent/created').handler({ agent });
  assert.equal(agent.ctx.tools.get('comfyui_image'), undefined);
  assert.ok(attempts.length > 1, 'the valid names are retried individually');
  assert.ok(attempts.every(({ deny }) => !deny.includes('missing_tool') && !deny.includes('run_code')));
});

test('review guards writes even when a tool is registered on the exact Agent', () => {
  const { agent, ownOnly, makeContext } = fixture();
  ownOnly.add('edit');
  const { ctx, guards, handlers } = makeContext();
  const allow = ['read', 'skill', 'web_fetch'];
  apply(ctx, {
    preset: 'pp-review',
    section: 'Read and report.',
    catalogFilter: { allow, includePresetTools: true },
    denyGuard: { allow, label: 'readonly-guard' },
  });
  handlers.get('agent/created').handler({ agent });
  assert.deepEqual(agent.ctx.tools.schemas().map(({ name }) => name), ['web_fetch', 'read', 'edit', 'run_code', 'skill']);
  const guard = guards[0];
  for (const name of ['edit', 'bash', 'pwsh', 'write', 'str_replace_editor', 'unrecognized_mutation']) {
    assert.match(guard({ name }), /readonly-guard/u);
  }
  for (const name of [...allow, 'run_code']) assert.equal(guard({ name }), undefined);
});

test('review PTC requires the native read-only sandbox and refuses escalation', () => {
  const { makeContext } = fixture();
  const { ctx, guards } = makeContext();
  apply(ctx, { preset: 'pp-review', section: '', denyGuard: { readonlyTransport: true } });
  const guard = guards[0];
  const session = {};
  let mode = 'workspace-write';
  const agent = {
    session,
    ctx: { get: () => ({ resolve: ({ session: requested }) => {
      assert.equal(requested, session);
      return { mode };
    } }) },
  };
  assert.match(guard({ name: 'run_code', agent }), /requires \/permission read-only/u);
  assert.match(guard({ name: 'run_code' }), /requires \/permission read-only/u);
  mode = 'read-only';
  assert.equal(guard({ name: 'run_code', agent, arguments: {} }), undefined);
  assert.match(guard({ name: 'run_code', agent, arguments: { sandbox_permissions: 'workspace-write' } }), /forbids escalation/u);
});

test('delegated review omits human-interaction and non-exploration tools', () => {
  const { agent, local, makeContext } = fixture();
  local.set('ask_user_question', { name: 'ask_user_question' });
  agent.session = { header: { delegationDepth: 1 } };
  const { ctx, handlers, guards } = makeContext();
  const allow = ['read', 'ask_user_question', 'web_fetch'];
  apply(ctx, {
    preset: 'pp-review',
    section: '',
    catalogFilter: { allow, includePresetTools: true },
    denyGuard: { allow, delegatedAllow: ['read'] },
  });
  handlers.get('agent/created').handler({ agent });
  assert.deepEqual(agent.ctx.tools.schemas().map(({ name }) => name), ['read', 'run_code']);
  assert.match(guards[0]({ name: 'ask_user_question', agent }), /disabled/u);
  assert.equal(guards[0]({ name: 'ask_user_question' }), undefined);
});

test('latest PTC catalog includes underlying bindings along with run_code', () => {
  const agent = {};
  const tools = {
    getAll: () => [{ name: 'run_code' }],
    selectRoot: (scope) => {
      assert.equal(scope, agent);
      return { bindings: (current) => {
        assert.equal(current, agent);
        return [{ name: 'read' }, { name: 'edit' }];
      } };
    },
  };
  assert.deepEqual(listPresetTools(tools, agent).map(({ name }) => name), ['run_code', 'read', 'edit']);
});

test('blank sessions can switch presets without carrying the previous tool mask', () => {
  const { agent, makeContext } = fixture();
  const first = makeContext();
  const second = makeContext();
  apply(first.ctx, { preset: 'pp-brief', section: '', catalogFilter: { allow: ['acp_status'] } });
  apply(second.ctx, {
    preset: 'pp-review',
    section: '',
    catalogFilter: { allow: ['web_fetch', 'read'], includePresetTools: true },
  });
  first.handlers.get('agent/created').handler({ agent });
  assert.equal(agent.ctx.tools.get('web_fetch'), undefined);
  // The arriving listener may run before the departing listener.
  second.handlers.get('agent-preset/selected').handler(agent.id, 'pp-review');
  first.handlers.get('agent-preset/selected').handler(agent.id, 'pp-review');
  assert.ok(agent.ctx.tools.get('web_fetch'));
  assert.equal(agent.ctx.tools.get('bash'), undefined);
  second.dispose();
  assert.ok(agent.ctx.tools.get('bash'));
});

test('brief removes plugin chatter and preserves user, instructions, and skill messages', async () => {
  const { makeContext } = fixture();
  const { ctx, handlers } = makeContext();
  apply(ctx, { preset: 'pp-brief', section: '', stripPluginMessages: true });
  const { handler, options } = handlers.get('agent/pre-step');
  const messages = ['user', 'plugin', 'agent-instructions', 'skill-invocation']
    .map((kind) => ({ source: { kind } }));
  const decision = { kind: 'accept', startsRequestSeries: true, messages };
  const output = await handler({}, async () => decision);
  assert.deepEqual(options, { prepend: true });
  assert.deepEqual(output, { ...decision, messages: [messages[0], messages[2], messages[3]] });
  const rejection = { kind: 'reject', reason: 'turn cancelled' };
  assert.equal(await handler({}, async () => rejection), rejection);
  assert.throws(() => apply(ctx, { section: 'Now: {{timestamp}}' }), /only the \{\{model\}\}/u);
});

test('all thirteen patches use host services and keep compaction and delegation wiring consistent', async () => {
  assert.equal(presetNames.length, 13);
  for (const [index, preset] of presetNames.entries()) {
    const patch = await readFile(new URL(`../presets/${preset}.patch.yml`, import.meta.url), 'utf8');
    const expressions = {
      tag: 'tag:yaml.org,2002:js',
      resolve: (value) => value,
    };
    const parsed = YAML.parseDocument(patch, { customTags: [expressions] });
    assert.deepEqual([...parsed.errors, ...parsed.warnings], []);
    const [{ insert: [row] }] = parsed.toJS();
    assert.equal(row.id, `preset-${preset}`);
    assert.equal(row.config.id, preset);
    assert.equal(row.config.order, ({ chat: 10, build: 20, review: 30, 'swarm-full': 40, dot: 50, architect: 110, 'self-audit': 120, 'swarm-scout': 130, 'swarm-lite': 140, 'swarm-auto': 150, brief: 160, batch: 170, delegate: 180 })[definitionId(preset)]);
    assert.deepEqual(row.inject, ['ppCompactionGate']);
    const plugins = new Map(row.config.plugins.map((plugin) => [plugin.id, plugin]));
    assert.equal(plugins.get('tool-presentation').config.mode, ['pp-brief', 'pp-chat'].includes(preset) ? 'native' : 'ptc');
    const instructions = plugins.get('agent-instructions').config;
    assert.deepEqual(instructions.instructionFileCandidates, ['AGENTS.md', 'CLAUDE.md', 'MEMORY.md']);
    assert.deepEqual(instructions.localInstructionFileCandidates, ['AGENTS.local.md', 'CLAUDE.local.md', 'MEMORY.local.md']);
    assert.deepEqual(plugins.get('compaction').config.map(({ id }) => id),
      ['compaction-basic', 'command-compact', 'tool-result-pruner']);
    assert.ok(row.config.plugins.every(({ isolate }) => !isolate?.fs));
    assert.ok(row.config.plugins.every(({ name }) => name !== '@deepseek-ai/dsh-fs-local'));
    const definition = definitions[index];
    const kit = plugins.get('powerpack-preset-kit').config;
    assert.equal(kit.preset, preset);
    assert.equal(plugins.has('delegation'), Boolean(definition.roles));
    assert.equal(Boolean(plugins.get('powerpack-runtime-tools')?.config.board), Boolean(definition.board));
    if (definition.readonly) assert.ok(kit.denyGuard.readonlyTransport);
    if (preset === 'pp-chat') {
      for (const id of ['delegation', 'tool-bash', 'tool-pwsh', 'tool-jobs', 'planning', 'tool-goal', 'tool-todo', 'powerpack-runtime-tools']) assert.ok(!plugins.has(id), id);
      for (const name of ['read', 'read_image', 'glob', 'grep', 'web_search', 'web_fetch']) assert.ok(kit.denyGuard.allow.includes(name), name);
      for (const name of ['write', 'edit', 'bash', 'swarm_board']) assert.ok(!kit.denyGuard.allow.includes(name), name);
    }
    if (preset === 'pp-dot') {
      assert.equal(plugins.get('powerpack-runtime-tools').config.dotMemory, true);
      assert.match(kit.section, /^你是用户的聊天助手/);
      assert.match(kit.section, /讨论或请你看看，不等于授权修改工作区/);
      assert.match(kit.section, /才按下面的工作流程处理/);
      assert.match(kit.section, /独立验证证据和显式 finalize/);
      assert.doesNotMatch(kit.section, /^你是使用.+工程代理/);
      assert.deepEqual(definition.roles, ['scout', 'coder', 'verifier']);
      assert.ok(definition.board && definition.audit);
    }
    if (preset === 'pp-review') {
      assert.ok(!plugins.has('delegation') && !plugins.has('tool-bash') && !plugins.has('tool-pwsh'));
    }
    if (preset === 'pp-batch') {
      assert.ok(!plugins.has('tool-ask-user') && !plugins.has('planning'));
      assert.equal(plugins.get('tool-goal').config.blockedAfterConsecutiveRounds, 3);
    }
    if (['pp-build', 'pp-delegate', 'pp-self-audit'].includes(preset)) {
      const delegation = plugins.get('delegation').config;
      const listRow = delegation.find(({ id }) => id === 'tool-subagent-list-agents');
      const exploreRow = delegation.find(({ id }) => id === 'tool-subagent-explore');
      const resolveExpression = (expression, { splitControl, independentPreset, backgroundMode = !independentPreset }) => JSON.parse(JSON.stringify(runInNewContext(expression, {
        baseUrl: 'file:///profile/package.json',
        ctx: { get: () => ({ installAnchor: 'file:///native/package.json' }) },
        process: { getBuiltinModule: () => ({ createRequire: () => Object.assign(
          (name) => {
            assert.equal(name, '@deepseek-ai/dsh-tool-subagent');
            return { Config: { dict: { ...(independentPreset ? { agentPreset: {} } : {}), ...(backgroundMode ? { backgroundMode: {} } : {}) } } };
          },
          { resolve: (name) => {
            assert.equal(name, '@deepseek-ai/dsh-tool-subagent-control/list-agents');
            if (!splitControl) throw Object.assign(new Error(), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
          } },
        ) }) },
      })));
      assert.equal(resolveExpression(listRow.disabled, { splitControl: true }), false);
      assert.equal(resolveExpression(listRow.disabled, { splitControl: false }), true);
      const explore = resolveExpression(exploreRow.config, { splitControl: true, independentPreset: false });
      assert.equal(explore.provider, 'spawn');
      assert.equal(explore.backgroundMode, 'continuable');
      assert.deepEqual(explore.toolFilter.allow, ['read', 'glob', 'grep', 'skill', 'send_message']);
      assert.ok(!explore.modelSelectionSettings);
      for (const splitControl of [true, false]) {
        assert.deepEqual(resolveExpression(exploreRow.config, { splitControl, independentPreset: true }), {
          provider: 'spawn', toolName: 'subagent_explore', agentPreset: 'pp-review',
        });
      }
      if (preset === 'pp-self-audit') {
        const verifierRow = delegation.find(({ id }) => id === 'tool-subagent-verifier');
        const verifier = resolveExpression(verifierRow.config, { splitControl: true, independentPreset: false });
        // Legacy native masks address inherited/global tools, not the child-local board.
        assert.deepEqual(verifier.toolFilter.allow, ['read', 'glob', 'grep', 'skill', 'send_message']);
      }
      if (preset === 'pp-delegate') {
        for (const [role,provider] of [['worker','spawn'],['fork','fork']]) {
          const row = delegation.find(({id}) => id === 'tool-subagent-' + role);
          const expected = {provider,toolName:'subagent_' + role};
          assert.deepEqual(resolveExpression(row.config,{splitControl:true,independentPreset:true,backgroundMode:false}),expected);
          assert.deepEqual(resolveExpression(row.config,{splitControl:false,independentPreset:false,backgroundMode:true}),{...expected,backgroundMode:'continuable'});
        }
      }
    }
  }
});

test('delegated filters mask parent schemas and deny hidden calls without affecting the parent', async () => {
  const { agent, local, makeContext } = fixture();
  const readonly = ['read', 'skill', 'swarm_board', 'send_message', 'acp_status'];
  const parent = ['enter_plan_mode', 'exit_plan_mode', 'create_goal', 'get_goal', 'update_goal', 'goal_complete',
    'ask_user_question', 'session_recall', 'list_agents', 'subagent_ops', 'subagent_coder'];
  for (const name of [...parent, ...readonly]) local.set(name, { name });
  const source = await readFile(new URL('../presets/pp-swarm-full.patch.yml', import.meta.url), 'utf8');
  const [{ insert: [preset] }] = YAML.parse(source, { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: value => value }] });
  const config = preset.config.plugins.find(row => row.id === 'powerpack-preset-kit').config;
  const { ctx, handlers, guards } = makeContext();
  apply(ctx, config);
  for (const delegationDepth of [0, 1]) {
    agent.session = { header: { delegationDepth } };
    handlers.get('agent/created').handler({ agent });
    for (const name of parent) {
      assert.equal(Boolean(agent.ctx.tools.get(name)), delegationDepth === 0, name);
      const denial = guards[0]({ agent, name });
      if (delegationDepth) assert.match(denial, /disabled in pp-swarm-full/);
      else assert.equal(denial, undefined);
    }
    for (const name of [...readonly, 'run_code', 'edit']) {
      assert.ok(agent.ctx.tools.get(name), name);
      assert.equal(guards[0]({ agent, name }), undefined);
    }
    handlers.get('agent/disposed').handler({ agent });
  }
});
