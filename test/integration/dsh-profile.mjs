// Run against a separately installed DSH CLI. This test creates a disposable Web profile.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listPresetTools } from '../../lib/preset-kit.js';
import { verifyDelegation, verifySelfAudit, verifySwarm } from './delegation.mjs';
import { verifySideChatRpc } from './sidechat-rpc.mjs';
import { verifyImagePayloadRecovery } from './image-payload.mjs';

const [installPrefix, packPath = fileURLToPath(new URL('../../', import.meta.url)), biliPath, biliMode = 'off']
  = process.argv.slice(2);
assert.ok(installPrefix, 'Pass the directory containing the standalone DSH npm installation');
assert.ok(['off', 'active'].includes(biliMode), 'Pass off or active as the billion-context mode');
const hostRequire = createRequire(join(resolve(installPrefix), 'package.json'));
const fromHost = (name) => import(pathToFileURL(hostRequire.resolve(name)).href);
const home = await mkdtemp(join(tmpdir(), 'dsh-powerpack-test-'));
process.env.DSH_HOME = join(home, 'dsh');
process.env.DSH_TELEMETRY_DISABLED = '1';
const profileName = 'powerpack-test';
const profileDir = join(process.env.DSH_HOME, 'profiles', profileName);
const presets = ["pp-chat","pp-dot","pp-build","pp-review","pp-batch","pp-delegate","pp-brief","pp-architect","pp-self-audit","pp-swarm-scout","pp-swarm-lite","pp-swarm-full","pp-swarm-auto"];
const sandboxModes = {
  'read-only': ['read-only', 'ask'],
  'workspace-write': ['workspace-write', 'ask'],
  'danger-full-access': ['danger-full-access', 'never'],
  'readonly-batch': ['read-only', 'never'],
  'workspace-batch': ['workspace-write', 'never'],
};

const biliActive = Boolean(biliPath && biliMode === 'active');
const fallback = process.env.POWERPACK_TEST_NATIVE_FALLBACK === '1';
let fixture;
let root;
try {
  if (biliPath) {
    process.env.XDG_DATA_HOME = join(home, 'data');
    process.env.XDG_CONFIG_HOME = join(home, 'config');
    process.env.XDG_CACHE_HOME = join(home, 'cache');
    process.env.XDG_STATE_HOME = join(home, 'state');
    process.env.BILLION_CONTEXT_PLUGIN = biliActive ? '1' : '0';
    if (biliActive) {
      // The real Bili plugin registers its gate. Its upstream manifest probe stays local.
      fixture = createServer((request, response) => {
        if (request.url === '/__bili/plugin/manifest') {
          response.writeHead(200, { 'content-type': 'application/json' });
          response.end(JSON.stringify({ version: '0.1.216' }));
        } else {
          response.writeHead(404).end();
        }
      });
      await new Promise((resolve, reject) => {
        fixture.on('error', reject);
        fixture.listen(0, '127.0.0.1', resolve);
      });
      process.env.BILLION_CONTEXT_ATTACH = `http://127.0.0.1:${fixture.address().port}`;
    }
  }
  const { initializeProfileFromDefault, runProfile } = await fromHost('@deepseek-ai/dsh/profile-boot');
  const { getDshRuntimeVersion, loadLayeredEnv } = await fromHost('@deepseek-ai/dsh-app-boot');
  const { assembleContextFor } = await fromHost('@deepseek-ai/dsh-agent');
  const { renderPrompt, renderContextSnapshot } = await fromHost('@deepseek-ai/dsh-system-prompt');
  initializeProfileFromDefault(profileName, 'web');
  const manifestPath = join(profileDir, 'package.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  for (const [name, location] of [['@local/dsh-powerpack', packPath], ...(biliPath ? [['billion-context', biliPath]] : [])]) {
    const destination = join(profileDir, 'node_modules', name);
    await mkdir(dirname(destination), { recursive: true });
    await symlink(resolve(location), destination, 'junction');
    manifest.dsh.profile.bundles.push(name);
    manifest.dependencies[name] = `link:${resolve(location)}`;
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  // The fixture uses a loopback listener without printing its short-lived authentication token.
  const overlay = join(home, 'web.patch.yml');
  const fallbackOverlay = fallback ? '- id: powerpack\n  config:\n    compaction:\n      fallbackToNative: true\n' : '';
  await writeFile(overlay, '- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n' + fallbackOverlay);
  const result = await runProfile({
    environment: loadLayeredEnv('powerpack-test'),
    profile: profileName,
    patchFiles: [overlay],
    args: ['--host', '127.0.0.1', '--port', '0', '--no-open'],
  });
  root = result.ctx;

  if (!root.get('ppCompactionGate')) {
    // Imports that fail before creating a fiber are summarized by the loader.
    await import(pathToFileURL(join(resolve(packPath), 'lib', 'index.js')).href);
    assert.fail('native loader did not publish the Powerpack gate');
  }
  const localUrl = `http://127.0.0.1:${root.webServer.port}/`;
  let webUrl;
  if (typeof root.connection?.authenticatedUrl === 'function') {
    webUrl = root.connection.authenticatedUrl(localUrl);
  } else {
    // Newer DSH publishes the host's sign-in URL via its entry URL event.
    const entries = [];
    root.emit(root.webServer, 'webserver/entry-url', localUrl, entries);
    webUrl = entries.find(({ open }) => open)?.url;
  }
  assert.ok(webUrl, 'DSH did not provide an authenticated entry URL');
  const web = await fetch(webUrl, { signal: AbortSignal.timeout(5000), redirect: 'manual' });
  const cookie = web.headers.get('set-cookie')?.split(';', 1)[0];
  assert.ok(cookie, 'web authentication did not issue a cookie');
  const shell = await fetch(new URL('/', webUrl), {
    signal: AbortSignal.timeout(5000),
    headers: { cookie },
  });
  assert.equal(shell.status, 200);
  assert.match(await shell.text(), /__DSH_BOOT__/);
  for (const [id, [sandbox, approval]] of Object.entries(sandboxModes)) {
    const options = root.permissionPresets.resolve(id);
    assert.deepEqual([options.sandbox, options.approval], [sandbox, approval], id);
  }

  // Test real loader entries without invoking a search provider or calling its network.
  const { probeSearch } = await import('../../lib/search-probe.js');
  const search = probeSearch(root);
  assert.ok(search.installedProviders.includes('@deepseek-ai/dsh-web-search-deepseek'), 'stock search not present in real loader inventory');
  assert.equal(search.state, 'stock-selected', JSON.stringify(search));
  // DSH 0.3 hides web_search when the selected backend has no usable credentials.
  // Keep the positive catalog and guard assertions below: use a real local provider
  // registration in our disposable profile, never an API key or a bypass.
  if (typeof root.web?.searchReady === 'function' && !await root.web.searchReady('deepseek')) {
    const provider = 'powerpack-offline-search';
    root.web.registerSearchProvider({
      id: provider, available: () => true, ready: async () => true,
      search: () => assert.fail('search should not make a request'),
    });
    await root.get('settings').mutate('web', [{ op: 'set', path: ['searchProvider'], value: provider }]);
    assert.equal(await root.web.searchReady('deepseek'), true);
  }
  const inventory = await root.agentPresets.compositionInventory();
  const nativePresets = inventory.filter(row => !row.id.startsWith('pp-'));
  assert.ok(nativePresets.some(row => row.id === 'standard'));
  for (const row of nativePresets) {
    assert.ok(!row.broken, row.id + ': ' + row.broken);
    const resolved = await root.agentPresets.resolve(row.id);
    assert.ok(resolved && !resolved.broken, row.id + ': ' + resolved?.broken);
  }
  console.log('Stock Web presets resolved:', nativePresets.map(row => row.id).join(', '));
  for (const preset of presets) {
    const installed = inventory.find(({ id }) => id === preset);
    assert.ok(installed && !installed.broken, installed?.broken ?? preset);
    for (const moduleName of ['@deepseek-ai/dsh-compaction-basic', '@deepseek-ai/dsh-command-compact']) {
      const component = installed.rows.find((row) => row.moduleName === moduleName);
      assert.equal(component?.enabled, fallback && !biliActive, `${preset}: ${moduleName}`);
    }
    const pruner = installed.rows.find((row) => row.moduleName === '@deepseek-ai/dsh-compaction-tool-result-pruner');
    assert.equal(pruner?.enabled, true, `${preset}: keep output pruning available`);
  }

  const cwd = join(home, 'project');
  await mkdir(cwd);
  const editFixture = join(cwd, 'file.txt');
  await writeFile(editFixture, 'first value');
  const bundled = (await root.skills.list({ cwd })).filter(({ provider }) => provider === 'powerpack-bundled');
  assert.equal(bundled.length, 9);
  assert.ok(bundled.some(({ name }) => name === 'dsh-forma-modeling'));
  const formaSkill = await root.skills.get('dsh-forma-modeling', { cwd });
  assert.equal(formaSkill?.provider, 'powerpack-bundled');
  assert.match(formaSkill.content, /references\/cli\.md/);
  assert.match(await readFile(join(dirname(formaSkill.path), 'references', 'cli.md'), 'utf8'), /forma-3d@0\.4\.5/);
  const skill = await root.skills.get('dsh-bundle-packaging', { cwd });
  assert.equal(skill?.name, 'dsh-bundle-packaging');
  const designSkill = await root.skills.get('dsh-impeccable', { cwd });
  assert.equal(designSkill?.provider, 'powerpack-bundled');
  assert.match(designSkill.content, /Critique.*Polish/s);
  assert.match(designSkill.content, /is read-only/);
  const skillDir = dirname(designSkill.path);
  for (const mode of ['critique', 'polish']) {
    assert.match(designSkill.content, new RegExp(`references/${mode}\\.md`));
    assert.match(await readFile(join(skillDir, 'references', `${mode}.md`), 'utf8'), new RegExp(`^# ${mode}`, 'i'));
  }
  console.log('PowerPack skill catalog: loaded dsh-forma-modeling and dsh-impeccable with their references');

  console.log('SideChat native RPC ' + await verifySideChatRpc(root, fromHost, cwd));
  const dotRow = await root.agentPresets.resolve('pp-dot');
  assert.ok(!dotRow.broken, dotRow.broken);
  const gateway = root.get('typertGateway');
  const dotRpc = (request, peer) => gateway.dispatchRpc(
    'powerpack/dotSession', { args: { request } }, AbortSignal.timeout(8000), peer,
  );
  assert.equal((await dotRpc({ action: 'binding' }, root.connection.operator)).ok, false);
  {
    const owner = root.connection.createPeer?.({ principal: { kind: 'owner' } });
    const setLegacy = (op) => root.get('settings').mutate('powerpack', [op]);
    const path = ['features', 'allowLegacyLocalSideChat'];
    try {
      if (!owner) await setLegacy({ op: 'set', path, value: true });
      const workspace = await root.workspaceRegistry.create(cwd);
      const callDot = async request => {
        const result = await dotRpc(request, owner ?? root.connection.operator);
        assert.equal(result.ok, true, JSON.stringify(result.error));
        return result.value;
      };
      const first = await callDot({ workspaceId: workspace.id });
      assert.equal(first.cwd, cwd);
      assert.equal((await callDot({})).dotSessionId, first.dotSessionId);
      const agent = root.agents.get(first.dotSessionId);
      console.log('Dot native capabilities (presence only): ' + JSON.stringify({
        followup: typeof agent.followup === 'function', steer: typeof agent.steer === 'function',
        cancel: typeof agent.cancel === 'function', whenIdle: typeof agent.whenIdle === 'function',
        inbox: Boolean(agent.inbox),
      }));
      const tools = new Set(listPresetTools(agent.ctx.tools, agent).map(({ name }) => name));
      for (const name of ['swarm_board', 'dot_memory', 'subagent_scout', 'subagent_coder', 'subagent_verifier']) {
        assert.ok(tools.has(name), `dot is missing ${name}`);
      }
      const saved = await root.get('ppRuntime').dotMemory(agent, { action: 'update', text: 'Use the integration fixture.' });
      assert.deepEqual(await callDot({ action: 'memory' }), saved);
      assert.equal(await readFile(join(process.env.DSH_HOME, 'powerpack', 'dot', 'memory.md'), 'utf8'), saved.memory);
      const assembly = await agent.ctx.systemPrompt.assemble(assembleContextFor(agent, AbortSignal.timeout(5000)));
      assert.match(renderContextSnapshot(assembly), /Use the integration fixture\./);
      console.log(`Dot RPC (${owner ? 'native owner' : 'legacy loopback'}), persistence, tool composition and memory context passed.`);
    } finally {
      if (owner) await owner.dispose();
      else await setLegacy({ op: 'unset', path });
    }
    assert.equal((await dotRpc({ action: 'binding' }, root.connection.operator)).ok, false);
  }
  for (const preset of presets.filter((id) => id !== 'pp-dot')) {
    const row = await root.agentPresets.resolve(preset);
    assert.ok(!row.broken, row.broken);
    const { agent, dispose } = await root.agents.create({
      sessionId: randomUUID(),
      meta: { cwd, agentPreset: preset },
      agentOptions: { provider: 'deepseek', model: 'deepseek-chat' },
      setup: (ctx) => root.agentPresets.mount(ctx, preset).then(() => undefined),
    });
    try {
      const runtime = agent.ctx.tools;
      const tools = new Set(listPresetTools(runtime, agent).map(({ name }) => name));
      const ptc = runtime.modeFor ? runtime.modeFor(agent) === 'ptc'
        : (await agent.ctx.systemPrompt.assemble(assembleContextFor(agent, AbortSignal.timeout(5000))))
          .tools.some(({ name }) => name === 'run_code');
      assert.equal(ptc, !['pp-brief', 'pp-self-audit', 'pp-chat'].includes(preset));
      const guardReason = (name) => {
        const execution = { agent, name, arguments: {} };
        return runtime.guardReason ? runtime.guardReason(execution) : runtime.checkGuards(execution)?.reason;
      };
      if (preset === 'pp-swarm-full') {
        for (const tool of ['swarm_board', 'session_recall', 'subagent_ops']) assert.ok(tools.has(tool), tool);
        const shape = runtime.get('swarm_board', agent)?.parameters ??
          listPresetTools(runtime, agent).find(tool => tool.name === 'swarm_board').parameters;
        assert.equal(shape.properties.tasks.items.type, 'object');
        assert.deepEqual(shape.properties.result.enum, ['passed', 'changes_requested']);
        assert.equal(shape.properties.notes.type, 'string');
      }
      assert.ok(tools.has('read'), `${preset} is missing its read tool`);
      for (const name of tools) {
        assert.ok(!name.startsWith('team_'), `${preset} exposes legacy team tool ${name}`);
      }
      if (['pp-review', 'pp-architect', 'pp-swarm-scout', 'pp-chat'].includes(preset)) {
        assert.equal(root.approval.effectivePolicy(agent.session), 'ask');
        assert.equal(root.sandboxPolicy.resolve({ session: agent.session }).mode, 'read-only');
        if (preset !== 'pp-chat') assert.equal(guardReason('run_code'), undefined);
        root.permissionPresets.set(agent.session, 'read-only');
        assert.equal(root.permissionPresets.current(agent.session), 'read-only');
        assert.equal(root.approval.effectivePolicy(agent.session), 'ask');
        if (preset !== 'pp-chat') assert.equal(guardReason('run_code'), undefined);
      }
      if (preset === 'pp-chat') {
        for (const name of ['read', 'glob', 'grep', 'web_search']) {
          assert.ok(tools.has(name), `chat is missing ${name}`);
          assert.equal(guardReason(name), undefined);
        }
        for (const name of ['write', 'edit', 'bash', 'pwsh', 'swarm_board', 'subagent_scout', 'subagent_coder', 'subagent_verifier']) {
          assert.ok(!tools.has(name), `chat exposes ${name}`);
          assert.match(guardReason(name), /readonly-guard/);
        }
      }
      if (preset === 'pp-review') {
        for (const name of ['write', 'edit', 'bash', 'pwsh', 'subagent_explore', 'subagent_worker']) {
          assert.ok(!tools.has(name), `review exposes ${name}`);
          assert.match(guardReason(name), /readonly-guard/);
        }
      }
      if (preset === 'pp-batch') {
        assert.ok(!tools.has('ask_user_question'));
        assert.ok(!tools.has('exit_plan_mode'));
        assert.ok(!tools.has('subagent_explore'));
      }
      if (preset === 'pp-delegate') {
        for (const name of ['subagent_explore', 'subagent_worker', 'subagent_fork']) assert.ok(tools.has(name), name);
      }
      if (preset === 'pp-brief') {
        assert.ok(!tools.has('ask_user_question'));
        assert.ok(![...tools].some((name) => name.startsWith('comfyui_')));
        const callId = randomUUID();
        const args = { file_path: editFixture, old_string: 'first', new_string: 'new' };
        const signal = AbortSignal.timeout(5000);
        const result = runtime.guardReason
          ? await runtime.execute({ name: 'edit', arguments: args, callId, signal, agent })
          : (await runtime.execute({
            calls: [{ type: 'tool-call', name: 'edit', arguments: JSON.stringify(args), id: callId }],
            signal,
            agent,
          })).results[0].result;
        assert.equal(result.error?.info?.code, 'FS_NOT_OBSERVED', JSON.stringify(result.error));
        assert.equal(await readFile(editFixture, 'utf8'), 'first value');
      }
      const promptHash = async () => {
        const assembly = await agent.ctx.systemPrompt.assemble(assembleContextFor(agent, AbortSignal.timeout(5000)));
        return createHash('sha256').update(renderPrompt(assembly)).digest('hex');
      };
      root.permissionPresets.set(agent.session, 'workspace-batch');
      assert.equal(root.permissionPresets.current(agent.session), 'workspace-batch');
      if (['pp-review', 'pp-architect', 'pp-swarm-scout'].includes(preset)) {
        assert.match(guardReason('run_code'), /read-only/);
      }
      const before = await promptHash();
      root.permissionPresets.set(agent.session, 'readonly-batch');
      assert.equal(root.permissionPresets.current(agent.session), 'readonly-batch');
      assert.equal(await promptHash(), before, `${preset}: permission switch changed the system prompt`);
      if (preset === 'pp-review') {
        assert.equal(guardReason('run_code'), undefined);
      }
      if (preset === 'pp-build') {
        await root.agentPresets.select(agent, 'pp-review');
        assert.equal(root.sandboxPolicy.resolve({ session: agent.session }).mode, 'read-only');
        await root.agentPresets.select(agent, 'pp-build');
        assert.equal(root.sandboxPolicy.resolve({ session: agent.session }).mode, 'read-only');
        root.permissionPresets.set(agent.session, 'workspace-write');
        assert.equal(guardReason('bash'), undefined);
        await root.agentPresets.select(agent, 'pp-chat');
        assert.equal(root.sandboxPolicy.resolve({ session: agent.session }).mode, 'read-only');
        await root.agentPresets.select(agent, 'pp-build');
        assert.equal(root.sandboxPolicy.resolve({ session: agent.session }).mode, 'workspace-write');
        await root.agentPresets.select(agent, 'pp-chat');
        root.permissionPresets.set(agent.session, 'readonly-batch');
        await root.agentPresets.select(agent, 'pp-build');
        assert.equal(root.permissionPresets.current(agent.session), 'readonly-batch');
      }
      if (preset === 'pp-brief') {
        const nonOwner = root.connection.createPeer?.({ principal: { kind: 'fixture' } });
        try {
          const readHud = sessionId => gateway.dispatchRpc('powerpack/status', { args: { request: { sessionId } } },
            AbortSignal.timeout(8000), nonOwner ?? root.connection.operator);
          const status = await readHud(agent.session.id);
          if (!nonOwner) {
            assert.equal(status.ok, true, JSON.stringify(status.error));
            assert.equal(status.value.sessions, undefined, 'the caller must not receive the bulk session list');
            assert.equal(status.value.hudSession.id, agent.session.id);
            assert.deepEqual(Object.keys(status.value.hudSession).sort(), ['activeSubagents', 'compaction', 'context', 'id', 'imageOffload', 'swarm', 'verification']);
            assert.equal((await readHud(randomUUID())).value.hudSession, undefined);
            console.log('Legacy HUD receives one native-readable session without opting in to SideChat or Dot.');
          } else {
            assert.equal(status.ok, false, 'modern host without owner auth must fail closed');
            assert.equal(status.error.code, 'remote-access/denied');
          }
        } finally {
          await nonOwner?.dispose();
        }
        const invoke = async line => {
          const execution = await root.commands.execute(agent, line, [], AbortSignal.timeout(10000));
          assert.equal(execution?.result?.kind, 'success', execution?.result?.text ?? line);
          return execution.result.text;
        };
        assert.match(await invoke('/pp-status'), /## Powerpack status/);
        assert.equal(JSON.parse(await invoke('/pp-status --json')).preset, preset);
        await invoke('/pp-handoff');
        assert.match(await invoke('/pp-resume'), /Use `\/pp-resume <number>` to restore/);
        assert.ok(JSON.parse(await invoke('/pp-resume --json')).some(entry => entry.sessionId === agent.session.id));
        await invoke('/pp-resume 1');
        assert.equal(await promptHash(), before);
      }
    } finally {
      await dispose();
    }
  }

  const status = await root.get('powerpack').status();
  assert.equal(status.headerWatermarkHud, 'warn-only');
  assert.equal(status.compaction, biliActive ? 'active' : fallback ? 'native' : 'billion-required');
  assert.equal(status.skillCount, bundled.length);
  assert.equal(status.audit.counts.fs_guard, 1);
  assert.ok(status.audit.recent.every((event) => Object.keys(event).every(
    (key) => ['type', 'timestamp', 'tool'].includes(key),
  )), 'audit exposes more than the event category, timestamp and tool');
  await verifyImagePayloadRecovery(root, fromHost, cwd);
  console.log('Native model-switch image trim and 413 retries passed.');
  const { shell: workerShell } = await verifyDelegation(root, fromHost, cwd);
  console.log(`Explore and worker sandbox separation passed. Worker shell check ${workerShell}.`);

  const swarmShell = await verifySwarm(root, fromHost, cwd);
  const selfAuditShell = await verifySelfAudit(root, fromHost, cwd);
  console.log(`Native verifier tools and reports passed. Read-only shell execution: swarm ${swarmShell}, self-audit ${selfAuditShell}.`);

  console.log(`DSH ${getDshRuntimeVersion()}: Web shell, preset inventory, mounted presets, skills and permission switching with stable system prompt hashes, native edit observation, and compaction (${biliPath ? biliMode : 'absent'}) passed`);
} finally {
  try {
    await root?.fiber.dispose();
  } finally {
    if (fixture) await new Promise((resolve) => fixture.close(resolve));
    await rm(home, { recursive: true, force: true });
  }
}
