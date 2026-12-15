import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';

assert.ok(process.env.npm_execpath, 'Run this check with npm run package:check');
const run = promisify(execFile);
const temp = await mkdtemp(join(tmpdir(), 'powerpack-package-'));
const npm = args => run(process.execPath, [process.env.npm_execpath, '--cache', join(temp, 'cache'), ...args], { maxBuffer: 4 * 1024 * 1024 });
try {
  const { stdout } = await npm(['pack', '--json', '--ignore-scripts', '--pack-destination', temp]);
  const [pack] = JSON.parse(stdout);
  const files = new Set(pack.files.map(file => file.path));
  for (const file of ['package.json', 'lib/index.js', 'lib/client.js', 'lib/shell-checks.js', 'lib/host-compat.js', 'lib/text-redaction.js'])
    assert.ok(files.has(file), `Missing installed file: ${file}`);
  for (const path of files) assert.doesNotMatch(path,
    /^(?:scripts\/|test\/|optional-skills\/)|^lib\/(?:dot-migration|preset-composer|runtime-telemetry)\.js$/,
    `Deferred or development-only file in package: ${path}`);
  await writeFile(join(temp, 'package.json'), '{"private":true}');
  await npm(['install', '--prefix', temp, '--package-lock=true', '--ignore-scripts', '--offline', '--no-audit', '--no-fund', join(temp, pack.filename)]);
  const requireInstalled = createRequire(join(temp, 'package.json'));
  const installed = JSON.parse(await readFile(requireInstalled.resolve('@local/dsh-powerpack/package.json'), 'utf8'));
  assert.equal(installed.version, pack.version);
  // A profile supplies these peers from the host. A second DSH or Cordis here creates
  // a separate plugin/service registry and can break unrelated native presets.
  const lock = JSON.parse(await readFile(join(temp, 'package-lock.json'), 'utf8'));
  assert.deepEqual(Object.keys(lock.packages).sort(), ['', 'node_modules/@local/dsh-powerpack']);
  const kit = await import(pathToFileURL(requireInstalled.resolve('@local/dsh-powerpack/preset-kit')).href);
  assert.equal(typeof kit.listPresetTools, 'function');
  const redactionUrl = new URL('lib/text-redaction.js', pathToFileURL(requireInstalled.resolve('@local/dsh-powerpack/package.json')));
  const { redactText } = await import(redactionUrl.href);
  assert.equal(redactText('OPENAI_API_KEY=example-value'), 'OPENAI_API_KEY=[REDACTED]');
  const client = await readFile(requireInstalled.resolve('@local/dsh-powerpack/client'), 'utf8');
  assert.match(client, /window\.__ModuleLoader__\.load/);
  assert.match(client, /const HOST_DOM/);
  console.log(`Installed tarball smoke passed: ${pack.filename}, ${files.size} files (${process.platform}, ${process.version})`);
} finally {
  await rm(temp, { recursive: true, force: true });
}
