import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inspectDotStore, migrateDotArchive, rollbackDotMigration } from '../lib/dot-migration.js';

test('dot-migration supports atomic backup, preserves memory.md, supports dry-run rollback and cleans post-migration bindings', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pp-dot-mig-'));
  t.after(() => rm(dir, { recursive: true, force: true }));

  const sid = '11111111-2222-4333-8444-555555555555';
  const sid2 = '22222222-3333-4444-8555-666666666666';
  await writeFile(join(dir, 'state.json'), JSON.stringify({ dotSessionId: sid }));
  await writeFile(join(dir, `ready-${sid}.json`), JSON.stringify({ dotSessionId: sid }));
  await writeFile(join(dir, 'memory.md'), '# Dot Memory\nKeep this note.\n');

  const dry = await migrateDotArchive({ directory: dir, dryRun: true });
  assert.equal(dry.migrated, false);
  assert.equal(dry.dryRun, true);
  assert.equal((await inspectDotStore(dir)).status, 'has-bindings');

  const live = await migrateDotArchive({ directory: dir });
  assert.equal(live.migrated, true);
  assert.equal(live.preservedMemory, true);
  assert.equal((await inspectDotStore(dir)).status, 'empty');
  assert.equal(await readFile(join(dir, 'memory.md'), 'utf8'), '# Dot Memory\nKeep this note.\n');

  // Simulate new post-migration binding that must be cleaned on rollback
  await writeFile(join(dir, `ready-${sid2}.json`), JSON.stringify({ dotSessionId: sid2 }));

  const dryRollback = await rollbackDotMigration({ backupDir: live.backupDir, directory: dir, dryRun: true });
  assert.equal(dryRollback.restored, false);
  assert.equal(dryRollback.dryRun, true);

  // Explicit target directory is mandatory
  await assert.rejects(() => rollbackDotMigration({ backupDir: live.backupDir }), /Explicit target directory is required/);

  const rolled = await rollbackDotMigration({ backupDir: live.backupDir, directory: dir });
  assert.equal(rolled.restored, true);
  const afterRollback = await inspectDotStore(dir);
  assert.equal(afterRollback.status, 'has-bindings');
  assert.equal(afterRollback.activeSessionId, sid);
  assert.ok(!afterRollback.bindingFiles.includes(`ready-${sid2}.json`));
});

test('dot-migration fails closed on corrupt binding state and symlinked memory.md', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pp-dot-corrupt-'));
  const outside = await mkdtemp(join(tmpdir(), 'pp-dot-outside-'));
  t.after(() => Promise.all([rm(dir, { recursive: true, force: true }), rm(outside, { recursive: true, force: true })]));

  await writeFile(join(outside, 'secret.txt'), 'secret');
  await symlink(join(outside, 'secret.txt'), join(dir, 'memory.md'));
  await assert.rejects(() => inspectDotStore(dir), /Refusing symlink/);

  await rm(join(dir, 'memory.md'));
  await writeFile(join(dir, 'state.json'), '{"dotSessionId": "not-a-uuid"}');
  await assert.rejects(() => migrateDotArchive({ directory: dir }), /Corrupt Dot binding file/);
});
