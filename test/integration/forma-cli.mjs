// Requires a separately installed Forma 0.4.5. No network or DSH credentials.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [cliPath] = process.argv.slice(2);
assert.ok(cliPath, 'Pass the path to forma-3d/bin/forma.mjs');
const cli = resolve(cliPath);
const home = await mkdtemp(join(tmpdir(), 'powerpack-forma-'));
const run = (...args) => execFileSync(process.execPath, [cli, ...args], {
  cwd: home, encoding: 'utf8', timeout: 15000, windowsHide: true,
});
const reference = await readFile(
  new URL('../../skills/dsh-forma-modeling/examples/mounting-plate.forma', import.meta.url), 'utf8',
);
try {
  assert.equal(run('--version').trim(), 'forma 0.4.5');
  for (const halfPitch of [18, 22]) {
    const name = `plate-${halfPitch * 2}mm`;
    const source = reference.replace('(-18,0,0), (18,0,0)', `(-${halfPitch},0,0), (${halfPitch},0,0)`);
    await writeFile(join(home, name + '.forma'), source);
    const result = run('eval', '--strict', '--out', name + '.glb', '--render', name + '.png', name + '.forma');
    assert.match(result, /unit=mm/);
    assert.match(result, /WT=ok NM=0 B=0/);
    assert.match(result, /size=\[60\.00,30\.00,6\.00\]/);
    assert.match(result, /section\(plate, z=0\.000\): loops=3/);
    run('eval', '--strict', '--out', name + '.stl', name + '.forma');

    const png = await readFile(join(home, name + '.png'));
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(png.readUInt32BE(16), 512);
    assert.equal(png.readUInt32BE(20), 512);
    const glb = await readFile(join(home, name + '.glb'));
    assert.equal(glb.toString('ascii', 0, 4), 'glTF');
    assert.equal(glb.readUInt32LE(4), 2);
    assert.equal(glb.readUInt32LE(8), glb.length);
    const gltf = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)));
    const pos = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
    const widths = pos.max.map((high, i) => high - pos.min[i]).sort((a, b) => a - b);
    for (const [i, width] of [0.006, 0.03, 0.06].entries()) {
      assert.ok(Math.abs(widths[i] - width) < 1e-6, 'GLB dimensions should be in meters');
    }

    const stl = await readFile(join(home, name + '.stl'));
    const faces = stl.readUInt32LE(80);
    assert.ok(faces > 0);
    assert.equal(stl.length, 84 + 50 * faces);
    const rings = new Map();
    for (let offset = 84; offset < stl.length; offset += 50) {
      for (let j = 0; j < 3; j++) {
        const i = offset + 12 + 12 * j;
        const [x, y, z] = [i, i + 4, i + 8].map(k => stl.readFloatLE(k));
        if (Math.abs(x) > 29.9 || Math.abs(y) > 14.9) continue; // outside perimeter
        const center = Math.sign(x) * halfPitch;
        assert.ok(Math.abs(Math.hypot(x - center, y) - 2.5) < 1e-4, 'hole center/radius mismatch');
        const key = `${center}/${z}`;
        if (!rings.has(key)) rings.set(key, new Set());
        rings.get(key).add(`${x},${y}`);
      }
    }
    for (const center of [-halfPitch, halfPitch]) {
      for (const z of [-3, 3]) assert.equal(rings.get(`${center}/${z}`)?.size, 32, 'through-hole ring missing');
    }
    console.log(`${name}: preview, metric GLB, and two STL through-holes verified`);
  }
} finally {
  await rm(home, { recursive: true, force: true });
}
