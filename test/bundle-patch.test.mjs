import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { presetNames as allPresets, syncPresets } from '../scripts/sync-presets.mjs';
import test from 'node:test';
import { parse } from 'yaml';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
// Loader expressions are checked as strings here and executed by the DSH profile smoke test.
const loaderYaml = { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: String }] };
const manifest = JSON.parse(await read('package.json'));
const presetNames = allPresets.map(name=>name.slice(3));
const patchPaths = ['./cordis.patch.yml', './fs-observation.patch.yml', ...presetNames.map((name) => `./presets/pp-${name}.patch.yml`)];

function* configurationRows(rows) {
  for (const row of rows) {
    yield row;
    if (row.group && Array.isArray(row.config)) yield* configurationRows(row.config);
  }
}

test('bundle manifest loads the host patch and all declared preset patches in order', async () => {
  assert.deepEqual(manifest.dependencies, {});
  assert.deepEqual(manifest.dsh.bundle.patch, patchPaths);
  const patches = await Promise.all(patchPaths.map(async (path) => parse(await read(path), loaderYaml)));
  const hostRows = patches[0].flatMap((entry) => entry.insert ?? [entry]);
  assert.deepEqual(hostRows.map((entry) => entry.id).sort(), ['permission', 'powerpack', 'powerpack-skills']);

  assert.deepEqual(patches[1], [{ id: 'fs-observation-policy', disabled: false }]);

  for (const [index, patch] of patches.slice(2).entries()) {
    assert.deepEqual(patch.flatMap((entry) => entry.insert ?? [entry]).map((entry) => entry.id), [
      `preset-pp-${presetNames[index]}`,
    ]);
    const [[preset]] = patch.map((entry) => entry.insert ?? [entry]);
    assert.equal(preset.name, '@deepseek-ai/dsh-agent-preset');
    assert.ok(preset.inject.includes('ppCompactionGate'));
    for (const row of configurationRows(preset.config.plugins)) {
      assert.notEqual(row.isolate?.fs, true);
      assert.notEqual(row.name, '@deepseek-ai/dsh-fs-local');
    }
  }
});

test('all runtime JavaScript fits the bundle budget', async () => {
  await syncPresets({ check: true });
  const runtimeFiles = (await readdir(new URL('lib/',root))).filter(name=>name.endsWith('.js')).map(name=>'lib/'+name);
  const sources = await Promise.all(runtimeFiles.map(read));
  const bytes = sources.reduce((total, source) => total + Buffer.byteLength(source), 0);
  assert.ok(bytes <= 449 * 1024, `runtime JavaScript exceeds the 449 KiB limit (${bytes} bytes)`);
  for (const [index, file] of runtimeFiles.entries()) {
    if (file === 'lib/client.js') {
      const src = sources[index];
      const generatedAvatar = src.match(/\/\/ BEGIN GENERATED ASSISTANT PIXEL ASSETS[\s\S]*?\/\/ END GENERATED ASSISTANT PIXEL ASSETS/u);
      assert.ok(generatedAvatar, 'assistant assets are embedded in a delimited block');
      assert.ok(Buffer.byteLength(generatedAvatar[0]) <= 48 * 1024, 'embedded assistant assets exceed 48 KiB');
      const logicBytes = Buffer.byteLength(src) - Buffer.byteLength(generatedAvatar[0]);
      assert.ok(logicBytes <= 188 * 1024, `client logic exceeds the 188 KiB limit (${logicBytes} bytes)`);
    } else {
      assert.ok(Buffer.byteLength(sources[index]) <= 48 * 1024, `${file} exceeds the 48 KiB limit`);
    }
  }
});

test('bilingual manifest metadata matches the DSH locale entries', async () => {
  const metadata = parse(await read('README.i18n.yaml'));
  for (const language of ['en', 'zh']) {
    const { meta } = JSON.parse(await read(`locale/${language}.json`));
    assert.equal(meta.title, metadata[language].name);
    assert.equal(meta.description, metadata[language].description);
  }
});
