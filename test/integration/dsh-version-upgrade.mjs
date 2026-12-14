import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const self = fileURLToPath(import.meta.url);
if (process.argv[2] !== '--phase') {
  const [oldHost, newHost, bundle, browserPrefix, chromiumPath] = process.argv.slice(2).map(value => resolve(value));
  assert(oldHost && newHost && bundle, 'Pass old host, new host, and candidate bundle directory');
  const seedBundle = process.env.POWERPACK_SEED_BUNDLE ? resolve(process.env.POWERPACK_SEED_BUNDLE) : bundle;
  const home = await mkdtemp(join(tmpdir(), 'powerpack-dsh-version-'));
  try {
    for (const [phase, host] of [['seed', oldHost], ['upgrade', newHost]]) {
      const result = spawnSync(process.execPath, [self, '--phase', phase, host, phase === 'seed' ? seedBundle : bundle, home, ...(browserPrefix ? [browserPrefix, chromiumPath] : [])], {
        stdio: 'inherit', timeout: process.platform === 'win32' ? 180000 : 60000,
      });
      if (result.error) throw result.error;
      assert.equal(result.status, 0, phase);
    }
  } finally { await rm(home, { recursive: true, force: true }); }
} else {
  const [phase, prefix, bundle, home, browserPrefix, chromiumPath] = process.argv.slice(3);
  const cwd = join(home, 'project');
  const profile = 'native-version-upgrade';
  Object.assign(process.env, { DSH_HOME: join(home, 'dsh'), DSH_TELEMETRY_DISABLED: '1' });
  const require = createRequire(join(prefix, 'package.json'));
  const load = name => import(pathToFileURL(require.resolve(name)).href);
  const hostVersion = JSON.parse(await readFile(join(prefix, 'node_modules/@deepseek-ai/dsh/package.json'), 'utf8')).version;
  const { initializeProfileFromDefault, runProfile } = await load('@deepseek-ai/dsh/profile-boot');
  const { loadLayeredEnv } = await load('@deepseek-ai/dsh-app-boot');
  const { LlmAdapter, createUserMessage } = await load('@deepseek-ai/dsh-llm');
  const profilePath = join(process.env.DSH_HOME, 'profiles', profile);
  if (phase === 'upgrade') await rm(profilePath, { recursive: true, force: true });
  initializeProfileFromDefault(profile, 'web');
  const path = join(profilePath, 'package.json');
  const manifest = JSON.parse(await readFile(path, 'utf8'));
  const name = '@local/dsh-powerpack';
  const link = join(profilePath, 'node_modules', name);
  await mkdir(dirname(link), { recursive: true });
  await symlink(bundle, link, 'junction');
  manifest.dsh.profile.bundles.push(name);
  manifest.dependencies[name] = 'link:' + bundle;
  await writeFile(path, JSON.stringify(manifest));
  const overlay = join(home, 'overlay.yml');
  await writeFile(overlay, '- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n');
  const { ctx } = await runProfile({ environment: loadLayeredEnv(profile), profile, patchFiles: [overlay],
    args: ['--host', '127.0.0.1', '--port', '0', '--no-open'] });
  const provider = 'version-fixture', model = 'offline';
  class Fixture extends LlmAdapter {
    async listModels() { return [{ provider, id: model, name: 'Offline version fixture' }]; }
    async *stream() {
      const text = 'durable test answer';
      yield { type: 'block-start', index: 0, blockType: 'text' };
      yield { type: 'text-delta', index: 0, text };
      yield { type: 'block-end', index: 0, block: { type: 'text', text } };
      yield { type: 'finish', reason: { kind: 'stop' } };
    }
  }
  ctx.llm.registerAdapter([provider], new Fixture());
  await ctx.agentDefaultModel.saveSelection({ provider, model });
  const owner = ctx.connection.createPeer?.({ principal: { kind: 'owner' } });
  if (!owner) await ctx.get('settings').mutate('powerpack', [{ op: 'set', path: ['features', 'allowLegacyLocalSideChat'], value: true }]);
  const rawDot = request => ctx.get('typertGateway').dispatchRpc('powerpack/dotSession', { args: { request } },
    AbortSignal.timeout(10000), owner ?? ctx.connection.operator);
  async function dot(request) {
    const result = await rawDot(request);
    assert(result.ok, JSON.stringify(result.error));
    return result.value;
  }
  const messageId = 'fa729d30-08bb-4690-bd47-4f075c762f90';
  const memory = 'Keep this upgrade fixture memory.';
  const stateFile = join(home, 'expected.json');
  if (phase === 'seed') {
    await mkdir(cwd, { recursive: true });
    const workspace = await ctx.workspaceRegistry.create(cwd);
    const { dotSessionId } = await dot({ workspaceId: workspace.id });
    await dot({ action: 'updateMemory', text: memory });
    const a = ctx.agents.get(dotSessionId);
    assert(a);
    a.followup(createUserMessage({ content: [{ type: 'text', text: 'preserve this existing chat' }], source: { kind: 'user', rpcId: messageId } }));
    for (let i = 0; i < 150 && !a.session.ownEvents().some(e => e.type === 'user/message'); i++) await sleep(40);
    for (let i = 0; i < 150 && a.status === 'running'; i++) await sleep(40);
    assert(a.session.ownEvents().some(e => e.type === 'user/message' && JSON.stringify(e.data).includes(messageId)));
    if (hostVersion.startsWith('0.2.2'))
      assert.deepEqual(a.session.ownEvents().filter(event => event.type === 'turn/start').map(event => event.data.turn), [1, 2]);
    await ctx.sessions.flush(a.session);
    await writeFile(stateFile, JSON.stringify({ dotSessionId, hostVersion }));
    console.log(`PASS ${hostVersion} persisted history and Dot memory in an isolated DSH_HOME`);
  } else {
    const { dotSessionId, hostVersion: seededBy } = JSON.parse(await readFile(stateFile, 'utf8'));
    assert.equal((await dot({ action: 'binding' })).dotSessionId, dotSessionId);
    assert.equal(ctx.agents.get(dotSessionId), undefined, 'old Dot starts cold');
    if (seededBy.startsWith('0.2.0') && hostVersion.startsWith('0.2.2')) {
      const bindingPath = join(process.env.DSH_HOME, 'powerpack', 'dot', 'state.json');
      const before = await readFile(bindingPath, 'utf8');
      for (const request of [{ action: 'open' }, { action: 'deliveryStatus', sessionId: dotSessionId, requestId: messageId }]) {
        const blocked = await rawDot(request);
        assert(!blocked.ok, 'the unsupported zero-turn fixture must not be silently replaced');
        assert.match(blocked.error.message, /turn\/start does not open the expected turn/);
        if (request.action === 'open') assert.equal(blocked.error.code, 'powerpack/dot-archive-incompatible');
      }
      let freshId;
      if (browserPrefix) {
        const { chromium } = createRequire(join(browserPrefix, 'package.json'))('playwright-core');
        const browser = await chromium.launch({ executablePath: chromiumPath });
        try {
          const page = await browser.newPage({ locale: 'en-US' });
          const baseUrl = 'http://127.0.0.1:' + ctx.webServer.port;
          const urls = [];
          if (!ctx.connection.authenticatedUrl) ctx.emit(ctx.webServer, 'webserver/entry-url', baseUrl, urls);
          await page.goto(ctx.connection.authenticatedUrl?.(baseUrl) ?? urls.find(item => item.open)?.url ?? baseUrl);
          const assistant = page.getByRole('button', { name: 'Assistant', exact: true });
          const onboarding = page.getByRole('dialog').getByRole('button', { name: /^(Continue|Configure later|Close)$/ }).first();
          for (let n = 0; ; n++) {
            try { await assistant.click({ timeout: 3000 }); break; }
            catch (error) {
              if (n >= 2 || !await onboarding.isVisible()) throw error;
              await onboarding.click();
            }
          }
          await page.getByRole('alert').filter({ hasText: 'This version cannot open the existing Assistant archive.' }).waitFor();
          assert.equal(await page.getByText('Dot needs an authenticated owner.', { exact: false }).count(), 0);
          const startFresh = page.getByRole('button', { name: 'Start fresh Assistant (keep memory)', exact: true });
          const confirm = page.getByRole('button', { name: 'Confirm new Assistant chat', exact: true });
          await startFresh.click();
          await confirm.waitFor();
          assert.equal((await dot({ action: 'binding' })).dotSessionId, dotSessionId);
          await page.getByRole('button', { name: 'Cancel', exact: true }).click();
          assert.equal(await confirm.count(), 0);
          await startFresh.click();
          await confirm.click();
          for (let attempt = 0; attempt < 150; attempt++) {
            freshId = (await dot({ action: 'binding' })).dotSessionId;
            if (freshId !== dotSessionId) break;
            await sleep(40);
          }
          assert.notEqual(freshId, dotSessionId);
          await page.locator(`[data-conversation-session="${freshId}"]`).waitFor();
        } finally { await browser.close(); }
      } else {
        const result = await dot({ action: 'recreateIncompatible' });
        assert.equal(result.recreated, true);
        freshId = result.dotSessionId;
      }
      assert.notEqual(freshId, dotSessionId);
      assert.equal(await readFile(bindingPath, 'utf8'), before);
      const replacement = JSON.parse(await readFile(join(dirname(bindingPath), 'replacement-' + dotSessionId + '.json'), 'utf8'));
      assert.equal(replacement.dotSessionId, freshId);
      assert.equal((await dot({ action: 'memory' })).memory, memory);
      assert.equal(ctx.agents.get(dotSessionId), undefined);
      assert.equal((await dot({ action: 'open' })).dotSessionId, freshId);
      assert.equal((await dot({ action: 'recreateIncompatible' })).recreated, false);
      console.log('PASS old zero-turn archive fails closed, then explicit replacement preserves the archive binding and memory');
      process.exit(0);
    }
    assert.equal((await dot({ action: 'deliveryStatus', sessionId: dotSessionId, requestId: messageId })).status, 'recorded');
    assert.equal(ctx.agents.get(dotSessionId), undefined, 'receipt lookup does not resume the old Dot');
    assert.equal((await dot({})).dotSessionId, dotSessionId);
    assert.equal((await dot({ action: 'memory' })).memory, memory);
    const observation = await ctx.get('sessionQuery').observeSession(dotSessionId, { projectionMode: 'none' });
    try {
      assert.equal(observation.source, 'prepared');
      assert.equal(observation.header.cwd, cwd);
      const events = typeof observation.data?.readEvents === 'function'
        ? await observation.data.readEvents(0, observation.cursor + 1)
        : observation.events;
      assert(events.some(e => e.type === 'user/message' && JSON.stringify(e.data).includes(messageId)));
    } finally { observation[Symbol.dispose](); }
    console.log(`PASS ${hostVersion} opens a cold Dot written by ${seededBy} without changing ID, history, or memory`);
  }
  process.exit(0);
}
