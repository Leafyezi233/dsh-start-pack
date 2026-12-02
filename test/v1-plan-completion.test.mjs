import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { currentCompaction, createWatermarkMonitor } from '../lib/compaction-gate.js';
import { currentGit, listRecentCheckpoints, saveCheckpoint } from '../lib/cross-session.js';
import { collectCheckpointEvidence } from '../lib/checkpoint-evidence.js';
import { createRuntime } from '../lib/runtime.js';
import { createObservation, pressureTokens } from '../lib/host-observation.js';

test('new native tokenMeter pressure takes precedence over the legacy projection', () => {
  const session = { id: 'main' };
  const services = {
    tokenMeter: { contextPressure: input => {
      assert.equal(input, session);
      return { pressureTokens: 164000 };
    } },
    sessionProjections: { stateOf: () => ({ pressureTokens: 150000 }) },
  };
  const agent = { session, ctx: { get: key => services[key] } };
  assert.equal(pressureTokens(agent), 164000);
  services.tokenMeter.contextPressure = () => ({});
  assert.equal(pressureTokens(agent), null);
  delete services.tokenMeter;
  assert.equal(pressureTokens(agent), 150000);
});

test('explicit compaction waits for its checkpoint and honors the native opt-out', async () => {
  const agent = { session: { id: 'main', header: {} } };
  const queued = Promise.withResolvers();
  let calls = 0;
  let enabled = true;
  const observation = createObservation({
    lookup: () => agent,
    checkpoint: () => { calls++; return queued.promise; },
    watermark: createWatermarkMonitor(),
    features: () => true,
    checkpointOnCompaction: () => enabled,
  });
  let returned = false;
  const result = observation.beforeTool({ agent, name: 'compress' }).then(() => { returned = true; });
  await Promise.resolve();
  assert.equal(returned, false);
  assert.equal(calls, 1);
  queued.resolve();
  await result;
  enabled = false;
  await observation.beforeTool({ agent, name: 'compress' });
  observation.event(agent.session, { type: 'compaction/start' });
  assert.equal(calls, 1);
});

test('active upstream verdict with no usable upstream gate never permits native fallback', () => {
  const native = { options: { name: 'billion-context' }, fiber: { state: 2 } };
  const gate = { options: { name: 'billion-context/dsh-compaction-gate' }, disabled: true };
  const ctx = { get: key => key === 'loader' ? { entries: () => [native, gate] } : undefined };
  const key = '__BILI_DSH_COMPACTION_VERDICT__';
  const previous = globalThis[key];
  globalThis[key] = 'active';
  try {
    assert.equal(currentCompaction(ctx), 'pending');
  } finally {
    if (previous === undefined) delete globalThis[key];
    else globalThis[key] = previous;
  }
});

test('handoff retains the first Git worktree status column and sanitizes imported checkpoint data', async t => {
  const base = await mkdtemp(join(tmpdir(), 'pp-plan-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const cwd = join(base, 'project');
  const store = join(base, 'checkpoints');
  await mkdir(cwd);
  const git = (...args) => execFileSync('git', args, { cwd, stdio: 'ignore' });
  git('init', '--quiet');
  await writeFile(join(cwd, 'existing.txt'), 'old');
  git('add', 'existing.txt');
  git('-c', 'user.name=fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--quiet', '-m', 'fixture');
  await writeFile(join(cwd, 'existing.txt'), 'new');
  const current = await currentGit(cwd);
  assert.equal(current.status, ' M existing.txt');
  const evidence = collectCheckpointEvidence({ session: { header: {} } }, current, {}, {});
  assert.equal(evidence.modifiedFiles[0].path, 'existing.txt');

  const file = await saveCheckpoint(store, cwd, { sessionId: 'imported' });
  const legacy = JSON.parse(await readFile(file, 'utf8'));
  legacy.goal = 'token=example-fixture-value';
  legacy.unexpected = 'payload';
  await writeFile(file, JSON.stringify(legacy));
  const [item] = await listRecentCheckpoints(store, cwd);
  assert.equal(item.updatedAt, legacy.updatedAt);
  assert.equal(item.goal, 'token=[REDACTED]');
  assert.ok(!Object.hasOwn(item, 'unexpected'));
});


test('runtime teardown waits for a disposal checkpoint to reach disk', async t => {
  const base = await mkdtemp(join(tmpdir(), 'pp-dispose-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const cwd = join(base, 'project');
  const store = join(base, 'checkpoints');
  await mkdir(cwd);
  const runtime = createRuntime({ get: () => undefined }, { checkpointDirectory: store });
  const agent = {
    session: { id: 'main', header: { cwd, agentPreset: 'pp-build' }, events: [] },
    ctx: { get: () => undefined },
  };
  runtime.created(agent);
  runtime.disposed(agent);
  await runtime.dispose();
  assert.equal((await listRecentCheckpoints(store, cwd))[0]?.sessionId, 'main');
  await assert.rejects(runtime.checkpoint(agent), /checkpoint unavailable/);
});
