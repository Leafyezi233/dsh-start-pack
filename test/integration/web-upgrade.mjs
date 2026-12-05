// Keep one disposable profile while swapping only the installed Powerpack artifact.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [prefix, baseline, candidate, chromium, phaseArg] = process.argv.slice(2);
assert.ok(prefix && baseline && candidate && chromium,
  'Pass the DSH install prefix (with SearXNG, Playwright fetch, and billion-context), then the unpacked old and new releases, and Chromium executable');
const fromHost = createRequire(join(resolve(prefix), 'package.json'));
const load = name => import(pathToFileURL(fromHost.resolve(name)).href);
const profileName = 'powerpack-upgrade';
const home = phaseArg ? dirname(process.env.DSH_HOME) : await mkdtemp(join(tmpdir(), 'dsh-powerpack-upgrade-'));
const profile = join(home, 'dsh', 'profiles', profileName);
const cwd = join(home, 'project');
Object.assign(process.env, {
  DSH_HOME: join(home, 'dsh'), DSH_TELEMETRY_DISABLED: '1', BILLION_CONTEXT_PLUGIN: '1',
  XDG_DATA_HOME: join(home, 'data'), XDG_CONFIG_HOME: join(home, 'config'),
  XDG_CACHE_HOME: join(home, 'cache'), XDG_STATE_HOME: join(home, 'state'),
});
for (const key of ['DSH_WEB_SEARCH_PROVIDER', 'DSH_WEB_FETCH_PROVIDER', 'SEARXNG_URL']) delete process.env[key];
const marker = 'Powerpack local retrieval fixture';
let searchHits = 0;
let fetchHits = 0;
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  if (url.pathname === '/__bili/plugin/manifest') {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ version: '0.1.218' }));
  } else if (url.pathname === '/search' && url.searchParams.get('format') === 'json' && [marker, marker + ' error'].includes(url.searchParams.get('q'))) {
    const httpError = url.searchParams.get('q') === marker + ' error';
    searchHits++;
    res.writeHead(httpError ? 503 : 200, { 'content-type': 'application/json' }).end(JSON.stringify(httpError
      ? { error: 'offline fixture unavailable' }
      : { results: [{ url: 'https://example.test/dsh-fixture', title: marker, content: 'Deterministic citation' }] }));
  } else if (url.pathname === '/article') {
    fetchHits++;
    res.writeHead(200, { 'content-type': 'text/html' })
      .end('<!doctype html><html><title>Powerpack fixture</title><main><h1>' + marker + '</h1><p>Local Chromium rendered this fixture.</p></main></html>');
  } else res.writeHead(404).end();
});
const name = '@local/dsh-powerpack';
const link = join(profile, 'node_modules', name);
const patch = join(profile, 'cordis.patch.yml');
const companions = ['dsh-web-search-searxng', 'dsh-web-fetch-playwright', 'billion-context'];
if (phaseArg) await verifyPhase(phaseArg);
else await verifyMigration();

async function verifyPhase(phase) {
  const base = process.env.BILLION_CONTEXT_ATTACH;
  const { runProfile } = await load('@deepseek-ai/dsh/profile-boot');
  const { loadLayeredEnv } = await load('@deepseek-ai/dsh-app-boot');
  let root;
  ({ ctx: root } = await runProfile({
    environment: loadLayeredEnv(profileName), profile: profileName, patchFiles: [],
    args: ['--host', '127.0.0.1', '--port', '0', '--no-open'],
  }));
  try {
    assert.ok(root.get('ppCompactionGate'), phase + ': Powerpack did not load');
    const artifact = phase === 'upgrade' ? candidate : baseline;
    const expectedSkills = (await readdir(join(resolve(artifact), 'skills'), { withFileTypes: true }))
      .filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
    assert.deepEqual((await root.skills.list({ cwd })).filter(row => row.provider === 'powerpack-bundled')
      .map(row => row.name).sort(), expectedSkills, phase + ': bundled skills differ from the installed artifact');
    const inventory = await root.agentPresets.compositionInventory();
    const installed = inventory.find(row => row.id === 'pp-self-audit');
    assert.ok(installed && !installed.broken, phase + ': preset did not load');
    assert.equal(installed.rows.find(row => row.moduleName === '@deepseek-ai/dsh-compaction-basic')?.enabled,
      false, phase + ': active billion-context must win over explicit native fallback');
    const { agent, dispose } = await root.agents.create({
      sessionId: randomUUID(), meta: { cwd, agentPreset: 'pp-self-audit' },
      agentOptions: { provider: 'deepseek', model: 'deepseek-chat' },
      setup: ctx => root.agentPresets.mount(ctx, 'pp-self-audit').then(() => undefined),
    });
    try {
      const runtime = root.get('ppRuntime');
      const { context, compaction } = runtime.statusFor(agent);
      assert.equal(compaction, 'active', phase + ': billion-context not active');
      assert.deepEqual([context.budget, context.warnRatio, context.triggerRatio], [175000, 0.61, 0.73],
        phase + ': compaction override not applied');
      const signal = () => AbortSignal.timeout(30000);
      const execute = async (name, args) => {
        const tools = agent.ctx.tools;
        if (typeof tools.guardReason === 'function') {
          return tools.execute({ name, arguments: args, callId: randomUUID(), signal: signal(), agent });
        }
        return (await tools.execute({ calls: [{ type: 'tool-call', name, id: randomUUID(),
          arguments: JSON.stringify(args) }], agent, signal: signal() })).results[0].result;
      };
      const result = await execute('web_search', { queries: [marker] });
      assert.equal(result.isError, false, phase + ': ' + JSON.stringify(result.error));
      assert.match(JSON.stringify(result.content), /https:\/\/example.test\/dsh-fixture/);
      if (phase === 'upgrade') {
        const { probeSearch } = await import(pathToFileURL(join(resolve(candidate), 'lib', 'search-probe.js')).href);
        const status = probeSearch(root);
        assert.equal(status.state, 'configured-unverified', JSON.stringify(status));
        assert.equal(status.selectedProvider, 'searxng');
        assert.doesNotMatch(JSON.stringify(status), /127\.0\.0\.1/);
        const failure = await execute('web_search', { queries: [marker + ' error'] });
        assert.equal(failure.isError, true, 'search silently fell back after the configured provider failed');
        const fetched = await execute('web_fetch', { url: base + '/article' });
        assert.equal(fetched.isError, false, JSON.stringify(fetched.error));
        assert.match(JSON.stringify(fetched.content), /Local Chromium rendered this fixture/);
      }
    } finally {
      await dispose();
    }
  } finally {
    await root.fiber.dispose();
    root = null;
  }
}

async function verifyMigration() {
  try {
    await new Promise((ready, reject) => server.once('error', reject).listen(0, '127.0.0.1', ready));
    const base = 'http://127.0.0.1:' + server.address().port;
    process.env.BILLION_CONTEXT_ATTACH = base;
    const { initializeProfileFromDefault } = await load('@deepseek-ai/dsh/profile-boot');
    initializeProfileFromDefault(profileName, 'web');
    await mkdir(cwd, { recursive: true });
    await mkdir(dirname(link), { recursive: true });
    const manifestPath = join(profile, 'package.json');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    for (const companion of companions) {
      const path = join(resolve(prefix), 'node_modules', companion);
      await symlink(path, join(profile, 'node_modules', companion), 'junction');
      manifest.dsh.profile.bundles.push(companion);
      manifest.dependencies[companion] = 'link:' + path;
    }
    // The logical bundle path stays constant. Only the installed package changes.
    manifest.dsh.profile.bundles.push(name);
    manifest.dependencies[name] = 'link:' + link;
    const manifestText = JSON.stringify(manifest, null, 2);
    await writeFile(manifestPath, manifestText);
    const patchText = `# Existing user settings: these bytes must survive upgrade and rollback.
- id: web-runtime
  config:
    openBrowser: false
    printUrl: false
- id: web
  config:
    searchProvider: searxng
    fetchProvider: playwright
- id: web-search-searxng
  config:
    baseURL: "${base}"
- id: web-fetch-playwright
  config:
    backend: local
    playwrightPath: ${JSON.stringify(resolve(chromium))}
    denoise: false
- id: powerpack
  config:
    compaction:
      contextBudgetTokens: 175000
      warnRatio: 0.61
      triggerRatio: 0.73
      fallbackToNative: true
      autoCheckpointOnCompact: false
`;
    await writeFile(patch, patchText);

    for (const [phase, location] of [['baseline', baseline], ['upgrade', candidate], ['rollback', baseline]]) {
      await rm(link, { force: true });
      await symlink(resolve(location), link, 'junction');
      const before = searchHits;
      // Restart with a fresh module resolver; resolving a relocated symlink in one
      // Node process is subject to its CJS realpath cache, unlike a real restart.
      await new Promise((ready, reject) => {
        const worker = spawn(process.execPath, [fileURLToPath(import.meta.url), prefix, baseline, candidate, chromium, phase],
          { stdio: 'inherit', env: process.env });
        worker.once('error', reject);
        worker.once('exit', (code, signal) => code === 0 ? ready() : reject(new Error(phase + ': child failed ' + (signal ?? code))));
      });
      assert.equal(searchHits - before, phase === 'upgrade' ? 2 : 1, phase + ': unexpected queries during status check or profile boot');
      assert.equal(await readFile(patch, 'utf8'), patchText, phase + ': profile override was rewritten');
      assert.equal(await readFile(manifestPath, 'utf8'), manifestText, phase + ': profile manifest was rewritten');
      console.log(phase + ': selected SearXNG tool and existing compaction/profile settings passed');
    }
    assert.equal(searchHits, 4);
    assert.ok(fetchHits > 0, 'Playwright provider did not reach the same local fixture');
    console.log('Real SearXNG bridge and Chromium fetch coexisted; no live search engine or model API called');
  } finally {
    try {
      if (server.listening) await new Promise(ready => server.close(ready));
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  }
}
