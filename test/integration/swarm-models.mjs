// Real host, installed bundle, isolated profile; only the in-process fixture adapter gets model requests.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [prefix, bundle] = process.argv.slice(2),
  load = createRequire(join(resolve(prefix), 'package.json'));
const host = (name) => import(pathToFileURL(load.resolve(name)).href);
const home = await mkdtemp(join(tmpdir(), 'pp-model-smoke-')),
  profile = 'test-model-routing',
  provider = 'pp-local-fixture';
process.env.DSH_HOME = join(home, 'dsh');
process.env.DSH_TELEMETRY_DISABLED = '1';
let root, handle;
try {
  const { initializeProfileFromDefault, runProfile } = await host('@deepseek-ai/dsh/profile-boot');
  const { loadLayeredEnv } = await host('@deepseek-ai/dsh-app-boot');
  initializeProfileFromDefault(profile, 'web');
  const dir = join(process.env.DSH_HOME, 'profiles', profile),
    manifestPath = join(dir, 'package.json');
  const manifest = JSON.parse(await readFile(manifestPath)),
    name = '@local/dsh-powerpack';
  const dest = join(dir, 'node_modules', name);
  await mkdir(dirname(dest), { recursive: true });
  await symlink(resolve(bundle), dest, 'junction');
  manifest.dsh.profile.bundles.push(name);
  manifest.dependencies[name] = 'link:' + resolve(bundle);
  await writeFile(manifestPath, JSON.stringify(manifest));
  const overlay = join(home, 'test.patch.yml');
  await writeFile(
    overlay,
    '- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n- id: powerpack\n  config:\n    swarm:\n      scoutModel: ' +
      provider +
      '/cheap-scout\n      workerModel: ' +
      provider +
      '/cheap-worker\n- id: subagent-model-selection-settings\n  config:\n    enabled: true\n    allowedModels:\n' +
      ['parent', 'cheap-scout', 'cheap-worker', 'explicit']
        .map((model) => '      - provider: ' + provider + '\n        model: ' + model + '\n')
        .join(''),
  );
  ({ ctx: root } = await runProfile({
    environment: loadLayeredEnv(profile),
    profile,
    patchFiles: [overlay],
    args: ['--host', '127.0.0.1', '--port', '0', '--no-open'],
  }));
  const { LlmAdapter } = await host('@deepseek-ai/dsh-llm'),
    seen = [];
  let advertiseScout = true,
    rejectScout = false,
    created = 0,
    catalogGate,
    overlapGate;
  const waitFor = async (test, label) => {
    for (let i = 0; i < 250 && !test(); i++) await new Promise((r) => setTimeout(r, 20));
    assert.ok(test(), label);
  };
  root.on(
    'agent/created',
    ({ agent }) => {
      if (agent.session.header.parentSession) created++;
    },
    { global: true },
  );
  class Offline extends LlmAdapter {
    async resolveModel(provider, model) {
      if (rejectScout && model === 'cheap-scout') throw new Error('fixture native resolver unavailable');
      return { id: model, name: model, provider, reasoning: { efforts: [{ id: 'low', name: 'Low' }] } };
    }
    async listModels(provider) {
      if (catalogGate && !catalogGate.entered) {
        catalogGate.entered = true;
        await catalogGate.release.promise;
      }
      return ['parent', ...(advertiseScout ? ['cheap-scout'] : []), 'cheap-worker', 'explicit'].map((id) => ({
        id,
        name: id,
        provider,
      }));
    }
    async *stream({ model, messages }) {
      const text = messages
        .filter((m) => m.role === 'user')
        .flatMap((m) => m.content)
        .find((b) => b.text?.startsWith('probe '))?.text;
      if (text) seen.push([text, model]);
      if (text?.startsWith('probe overlap ') && overlapGate) await overlapGate.promise;
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text: 'done' };
      yield { type: 'block-end', index: 0, block: { type: 'text', text: 'done' } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }
  root.llm.registerAdapter([provider], new Offline());
  const cwd = join(home, 'project');
  await mkdir(cwd);
  for (const preset of ['pp-delegate', 'pp-swarm-full']) {
    const id = randomUUID(),
      board = preset === 'pp-swarm-full';
    handle = await root.agents.create({
      sessionId: id,
      agentOptions: { provider, model: 'parent' },
      meta: { cwd, agentPreset: preset },
      setup: (c) => root.agentPresets.mount(c, preset).then(() => undefined),
    });
    const a = handle.agent,
      t = a.ctx.tools,
      old = typeof t.presentAs === 'function';
    if (board) {
      // Real board planning switches this parent to native presentation. Do not register
      // a second executor on rc.2.2; native role calls below go through the installed preset.
      await root.get('ppRuntime').board(a, {
        action: 'plan',
        tasks: [{ id: 'bootstrap', role: 'coder', writeScopes: ['src/bootstrap.js'] }],
      });
    } else if (old) t.presentAs('native');
    else if (typeof t.setExecutor === 'function') {
      const { NativeToolExecutor } = await host('@deepseek-ai/dsh-tool-executor-native');
      a.ctx.effect(() => t.setExecutor(new NativeToolExecutor(a.ctx)));
    } else {
      const { NativeToolRegistry } = await host('@deepseek-ai/dsh-tool-registry-native');
      t.setRoot(new NativeToolRegistry());
    }
    async function call(name, args) {
      const callId = randomUUID(),
        signal = AbortSignal.timeout(20000);
      return old
        ? await t.execute({ name, arguments: args, callId, signal, agent: a })
        : (
            await t.execute({
              calls: [{ type: 'tool-call', name, arguments: JSON.stringify(args), id: callId }],
              signal,
              agent: a,
            })
          ).results[0].result;
    }
    const scout = board ? 'scout' : 'explore',
      worker = board ? 'coder' : 'worker';
    for (const name of [scout, worker]) {
      const props = t.get('subagent_' + name, a)?.parameters?.properties;
      assert.ok(props?.provider && props?.model, preset + ': missing native route fields for ' + name);
    }
    const cases = [
      [scout, false, 'cheap-scout'],
      [worker, false, 'cheap-worker'],
      [scout, true, 'explicit'],
      [worker, true, 'explicit'],
      ['fork', false, 'parent'],
      ...(board ? [['verifier', false, 'parent']] : []),
    ];
    for (const [role, explicit, expected] of cases) {
      const tag = 't' + cases.findIndex((row) => row[0] === role && row[1] === explicit),
        prompt = 'probe ' + preset + ' ' + tag;
      if (board) {
        const task = {
          id: tag,
          role,
          ...(['coder', 'fork'].includes(role) && { writeScopes: ['src/' + tag + '.js'] }),
        };
        const planned = await call('swarm_board', { action: 'plan', tasks: [task] });
        assert.equal(planned.isError, false, JSON.stringify(planned.content));
      }
      const args = {
        description: 'Offline route ' + (board ? '[pp-task:' + tag + ']' : ''),
        prompt,
        ...(explicit && { provider, model: 'explicit' }),
        ...(old && { run_in_background: false }),
      };
      const result = await call('subagent_' + role, args);
      assert.equal(result.isError, false, JSON.stringify(result.content));
      for (let i = 0; i < 250 && !seen.some(([tag]) => tag === prompt); i++)
        await new Promise((r) => setTimeout(r, 20));
      assert.ok(
        seen.some(([tag, model]) => tag === prompt && model === expected),
        JSON.stringify({ prompt, expected, seen }),
      );
      if (role === scout || role === worker) {
        const receipt = await call('subagent_ops', { action: 'list', includeEnded: true });
        const rows = receipt.value ?? JSON.parse(receipt.content[0].text);
        assert.ok(
          rows.some(
            (r) =>
              r.modelRoute?.model === expected &&
              r.modelRoute?.source === (explicit ? 'explicit' : 'role-default'),
          ),
          JSON.stringify(rows),
        );
      }
      console.log('PASS', preset, role, explicit ? 'explicit' : 'native/default', expected);
    }
    if (!board) {
      const dispatch = (role, prompt, extra = {}) =>
        call('subagent_' + role, {
          description: prompt,
          prompt,
          ...(old && { run_in_background: false }),
          ...extra,
        });
      const has = (tag, model) => seen.some(([text, route]) => text === tag && route === model);
      const legacy = !!(await host('@deepseek-ai/dsh-tool-subagent')).Config.dict.modelSelectionSettings;
      const run = async (role, tag, model, extra) => {
        const res = await dispatch(role, tag, extra);
        assert.equal(res.isError, false, JSON.stringify(res.content));
        await waitFor(() => has(tag, model), tag + ': expected ' + model);
      };
      const miss = async (extra, diagnostic) => {
        const before = created,
          tag = 'probe invalid ' + Object.keys(extra).join('-');
        const res = await dispatch('explore', tag, extra);
        assert.equal(res.isError, true, JSON.stringify(res.content));
        assert.match(JSON.stringify(res.content), diagnostic);
        assert.equal(created, before);
        assert.ok(!seen.some(([text]) => text === tag));
      };
      await miss({ provider }, /provider.*model.*supplied together/);
      console.log('PASS provider-only: native validation, no child/request');
      if (legacy) {
        await run('explore', 'probe effort only', 'cheap-scout', { reasoning_effort: 'low' });
        console.log('PASS effort-only: native effort accepted, actual scout default');
      } else {
        await miss({ reasoning_effort: 'low' }, /reasoning_effort.*requires both/);
        console.log('PASS effort-only: native pairing rule, no child/request');
      }
      const scoutProbe = 'probe overlap scout',
        workerProbe = 'probe overlap worker';
      overlapGate = Promise.withResolvers();
      const overlapping = Promise.all([
        run('explore', scoutProbe, 'cheap-scout'),
        run('worker', workerProbe, 'cheap-worker'),
      ]);
      // Turn any early assertion into an observed result before either native stream is released.
      const both = overlapping.then(
        () => null,
        (error) => error,
      );
      try {
        await waitFor(
          () => has(scoutProbe, 'cheap-scout') && has(workerProbe, 'cheap-worker'),
          'both child streams must overlap',
        );
      } finally {
        overlapGate.resolve();
        overlapGate = undefined;
        const earlyError = await both;
        if (earlyError) throw earlyError;
      }
      console.log('PASS simultaneous scout and worker streams: separate role defaults');

      // Pause PowerPack's first catalog lookup after it captured the old route. Change
      // the actual running loader entry in this disposable DSH profile before native spawn.
      const entry = [...root.get('loader').entries()].find((e) => e.options.id === 'powerpack');
      assert.ok(entry?.options.config?.swarm?.scoutModel, 'running PowerPack entry');
      const previous = entry.options.config;
      const gate = (catalogGate = { entered: false, release: Promise.withResolvers() });
      const raceTag = 'probe changed in flight';
      const pending = dispatch('explore', raceTag);
      try {
        await waitFor(() => gate.entered, 'captured expected route');
        await entry.update({
          config: { ...previous, swarm: { ...previous.swarm, scoutModel: provider + '/parent' } },
        });
        gate.release.resolve();
        const res = await pending;
        assert.equal(res.isError, true, JSON.stringify(res.content));
        assert.match(
          JSON.stringify(res.content),
          /does not match role-default.*stopped before the first model call/,
        );
        assert.ok(!seen.some(([text]) => text === raceTag));
      } finally {
        gate.release.resolve();
        catalogGate = undefined;
        await entry.update({ config: previous });
        await pending;
      }
      await run('explore', 'probe after race', 'cheap-scout');
      console.log(
        'PASS live settings race: parent route blocked before first request, next dispatch recovered',
      );
      advertiseScout = false;
      const n = created,
        result = await call('subagent_explore', {
          description: 'Unavailable default',
          prompt: 'probe never start',
        });
      assert.equal(result.isError, true);
      assert.match(JSON.stringify(result.content), /not dispatched; no automatic parent-model retry/);
      assert.equal(created, n);
      assert.ok(!seen.some(([tag]) => tag === 'probe never start'));
      console.log('PASS unavailable default: zero child sessions, zero requests');
      advertiseScout = true;
      rejectScout = true;
      const denied = await dispatch('explore', 'probe rejected native route');
      assert.equal(denied.isError, true);
      assert.match(
        JSON.stringify(denied.content),
        /actual child route unknown; no automatic parent-model retry.*fixture native resolver unavailable/,
      );
      assert.equal(created, n);
      assert.ok(!seen.some(([tag]) => tag === 'probe rejected native route'));
      rejectScout = false;
      console.log(
        'PASS advertised but native resolution failed: parent sees unknown route and reason, zero requests',
      );
    }
    await handle.dispose();
    handle = undefined;
  }
} finally {
  await handle?.dispose();
  await root?.fiber.dispose();
  await rm(home, { recursive: true, force: true });
}
