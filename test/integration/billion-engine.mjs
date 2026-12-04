/** A real Billion-context proxy and DSH tool registry, with a loopback-only model. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const [prefix, packageDir, pack = fileURLToPath(new URL('../../', import.meta.url))] = process.argv.slice(2);
assert(prefix && packageDir, 'Pass a DSH install prefix and an installed Billion-context package directory.');
const require = createRequire(join(resolve(prefix), 'package.json'));
const host = name => import(pathToFileURL(require.resolve(name)).href);
const home = await mkdtemp(join(tmpdir(), 'pp-bili-real-'));
const listen = server => new Promise((resolveListen, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', () => resolveListen(server.address().port));
});
const marker = 'OFFLINE_FOLD_SUMMARY: The project limit is exactly 917 seats. Retain this constraint on later turns.';
let lastWire, ticks = 0;
const model = createServer(async (req, res) => {
  try {
    let body = '';
    for await (const chunk of req) body += chunk;
    const input = JSON.parse(body);
    lastWire = body;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: 'local_' + (++ticks), type: 'message', role: 'assistant',
      model: input.model, content: [{ type: 'text', text: 'Synthetic local model reply.' }],
      stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 150, output_tokens: 12 } }));
  } catch { res.writeHead(400).end(); }
});
let proxy, ctx;
try {
  const modelPort = await listen(model);
  const probe = createServer();
  const port = await listen(probe);
  await new Promise(resolveClose => probe.close(resolveClose));
  const base = 'http://127.0.0.1:' + port;
  // Only the dummy loopback model is configured; do not inherit user credentials or settings.
  proxy = spawn(process.execPath, [join(resolve(packageDir), 'dist/index.js')], {
    env: { PATH: process.env.PATH, HOME: home, XDG_DATA_HOME: join(home, 'data'),
      XDG_CONFIG_HOME: join(home, 'config'), XDG_STATE_HOME: join(home, 'state'),
      XDG_CACHE_HOME: join(home, 'cache'), ACP_HOST: '127.0.0.1', ACP_PORT: String(port),
      ACP_UPSTREAM: 'http://127.0.0.1:' + modelPort, ACP_AUTO_UPDATE: '0', BILI_ADVISORY_CHECK: '0', BILI_MITM: '0' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  async function get(path) {
    const result = await fetch(base + path, { signal: AbortSignal.timeout(5000) });
    assert(result.ok, path + ': ' + result.status);
    return result.json();
  }
  let manifest;
  for (let i = 0; i < 60 && !manifest && proxy.exitCode === null; i++) {
    manifest = await get('/__bili/plugin/manifest').catch(() => null);
    if (!manifest) await sleep(150);
  }
  assert(manifest?.tools?.anthropic?.some(tool => tool.name === 'compress'));
  Object.assign(process.env, { DSH_HOME: join(home, 'dsh'), DSH_TELEMETRY_DISABLED: '1',
    XDG_DATA_HOME: join(home, 'data'), XDG_CONFIG_HOME: join(home, 'config'), XDG_STATE_HOME: join(home, 'state'),
    XDG_CACHE_HOME: join(home, 'cache'), BILLION_CONTEXT_PLUGIN: '1', BILLION_CONTEXT_ATTACH: base });
  const { initializeProfileFromDefault, runProfile } = await host('@deepseek-ai/dsh/profile-boot');
  const { loadLayeredEnv } = await host('@deepseek-ai/dsh-app-boot');
  const profile = 'pp-bili-real';
  initializeProfileFromDefault(profile, 'web');
  const profileDir = join(process.env.DSH_HOME, 'profiles', profile);
  const profileFile = join(profileDir, 'package.json');
  const json = JSON.parse(await readFile(profileFile, 'utf8'));
  for (const [name, dir] of [['@local/dsh-powerpack', pack], ['billion-context', packageDir]]) {
    const link = join(profileDir, 'node_modules', name);
    await mkdir(dirname(link), { recursive: true });
    await symlink(resolve(dir), link, 'junction');
    json.dsh.profile.bundles.push(name);
    json.dependencies[name] = 'link:' + resolve(dir);
  }
  await writeFile(profileFile, JSON.stringify(json));
  const overlay = join(home, 'overlay.yml');
  await writeFile(overlay, '- id: web-runtime\n  config:\n    openBrowser: false\n    printUrl: false\n');
  ({ ctx } = await runProfile({ environment: loadLayeredEnv(profile), profile, patchFiles: [overlay],
    args: ['--host', '127.0.0.1', '--port', '0', '--no-open'] }));
  assert.equal((await ctx.get('powerpack').status()).compaction, 'active');
  const cwd = join(home, 'project');
  await mkdir(cwd);
  const preset = 'pp-build';
  const { agent, dispose } = await ctx.agents.create({ sessionId: randomUUID(), meta: { cwd, agentPreset: preset },
    agentOptions: { provider: 'deepseek', model: 'deepseek-chat' },
    setup: ctx2 => ctx.agentPresets.mount(ctx2, preset).then(() => undefined) });
  try {
    const sid = agent.session.id;
    let compress;
    for (let i = 0; i < 30 && !compress; i++) {
      compress = agent.ctx.tools.get('compress', agent);
      if (!compress) await sleep(150);
    }
    assert(compress, 'Powerpack preset did not expose the native Billion-context tool');
    for (const name of ['acp_status', 'decompress', 'search_context']) assert(agent.ctx.tools.get(name, agent), name);
    const messages = [];
    async function turn(text) {
      messages.push({ role: 'user', content: text });
      // Exercise the real proxy wire with the same identifier sent by its DSH adapter.
      const response = await fetch(base + '/v1/messages', { method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': 'dummy-loopback',
          'anthropic-version': '2023-06-01', 'x-bili-plugin': 'dsh', 'x-bili-plugin-conversation': sid },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 256, messages }), signal: AbortSignal.timeout(6000) });
      assert(response.ok, 'local proxy completion: ' + response.status);
      messages.push({ role: 'assistant', content: (await response.json()).content });
    }
    for (let i = 0; i < 6; i++) await turn('ARCHIVED_FIXTURE_' + i + ' ' + 'synthetic notes with reproducible structure '.repeat(150));
    assert.match(lastWire, /ARCHIVED_FIXTURE_1/);
    const beforeBytes = Buffer.byteLength(lastWire);
    const path = '/__bili/plugin/status?conversationId=' + encodeURIComponent(sid);
    const before = await get(path);
    assert.equal(before.sessionId, sid);
    const range = before.compressibleRanges[0];
    assert(range);
    const result = await compress.execute({ content: range.startRef + '–' + range.endRef + ' Test constraints\n' + marker },
      { agent, callId: randomUUID(), signal: AbortSignal.timeout(10000) });
    assert.match(result, /Compressed/);
    assert((await get(path)).blocks.length > before.blocks.length, 'real proxy did not store a folded block');
    await turn('Continue from the compressed context.');
    assert(lastWire.includes(marker), 'next model request did not receive the summary');
    assert.doesNotMatch(lastWire, /ARCHIVED_FIXTURE_1/);
    assert.match(lastWire, /ARCHIVED_FIXTURE_5/);
    assert(Buffer.byteLength(lastWire) < beforeBytes, 'post-fold request did not shrink');
    console.log('PASS real Billion-context: DSH preset tool folded history, then the loopback model received the summary and recent context.');
  } finally { await dispose(); }
} finally {
  try { await ctx?.fiber.dispose(); } finally {
    if (proxy && proxy.exitCode === null) {
      proxy.kill();
      await Promise.race([once(proxy, 'exit'), sleep(1500)]);
    }
    await new Promise(resolveClose => model.close(resolveClose));
    await rm(home, { recursive: true, force: true });
  }
}
