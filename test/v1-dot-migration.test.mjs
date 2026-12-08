import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inspectDotStore, migrateDotArchive, rollbackDotMigration } from '../lib/dot-migration.js';

test('dot-migration supports dry-run, preserves memory.md on live migration, and rolls back cleanly', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pp-dot-mig-'));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const empty = await inspectDotStore(dir);
  assert.equal(empty.status, 'empty');

  const sid = '11111111-2222-4333-8444-555555555555';
  await writeFile(join(dir, 'state.json'), JSON.stringify({ dotSessionId: sid }));
  await writeFile(join(dir, `ready-${sid}.json`), JSON.stringify({ dotSessionId: sid }));
  await writeFile(join(dir, 'memory.md'), '# Dot Memory\nKeep this note.\n');

  const dry = await migrateDotArchive({ directory: dir, dryRun: true });
  assert.equal(dry.migrated, false);
  assert.equal(dry.dryRun, true);
  assert.deepEqual(dry.wouldResetFiles, [`ready-${sid}.json`, 'state.json']);
  assert.equal(dry.preservedMemory, true);
  // Dry run must leave state.json untouched
  assert.equal((await inspectDotStore(dir)).status, 'has-bindings');

  const live = await migrateDotArchive({ directory: dir });
  assert.equal(live.migrated, true);
  assert.equal(live.preservedMemory, true);
  assert.equal((await inspectDotStore(dir)).status, 'empty');
  assert.equal(await readFile(join(dir, 'memory.md'), 'utf8'), '# Dot Memory\nKeep this note.\n');

  const rolled = await rollbackDotMigration({ backupDir: live.backupDir, directory: dir });
  assert.equal(rolled.restored, true);
  const afterRollback = await inspectDotStore(dir);
  assert.equal(afterRollback.status, 'has-bindings');
  assert.equal(afterRollback.activeSessionId, sid);
});

test('dot-migration fails closed on corrupt binding state without touching files', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pp-dot-corrupt-'));
  t.after(() => rm(dir, { recursive: true, force: true }));

  await writeFile(join(dir, 'state.json'), '{"dotSessionId": "not-a-uuid"}');
  await assert.rejects(() => migrateDotArchive({ directory: dir }), /Corrupt Dot binding file/);
});
