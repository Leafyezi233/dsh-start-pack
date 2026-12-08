import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffCheckpoints, inspectRedactions, selectCheckpointItems } from '../lib/cross-session.js';
import { describePreset, resolveScenarioPreset } from '../lib/preset-composer.js';

test('preset-composer maps scenarios accurately, blocks prototype lookup, and never silently escalates or drops strictAudit', () => {
  assert.equal(resolveScenarioPreset({ mode: 'chat' }).preset, 'pp-chat');
  assert.equal(resolveScenarioPreset({ mode: 'build' }).preset, 'pp-build');
  assert.equal(resolveScenarioPreset({ mode: 'build', writeAccess: 'read-only' }).preset, 'pp-review');
  assert.equal(resolveScenarioPreset({ mode: 'build', strictAudit: true }).preset, 'pp-self-audit');
  assert.equal(resolveScenarioPreset({ mode: 'build', minimalContext: true }).preset, 'pp-brief');
  assert.equal(resolveScenarioPreset({ mode: 'build', writeAccess: 'workspace-batch' }).preset, 'pp-batch');
  assert.equal(resolveScenarioPreset({ mode: 'swarm', swarmTier: 'full' }).preset, 'pp-swarm-full');
  assert.equal(resolveScenarioPreset({ mode: 'swarm', writeAccess: 'read-only' }).preset, 'pp-swarm-scout');
  assert.equal(resolveScenarioPreset({ mode: 'dot' }).preset, 'pp-dot');
  assert.equal(describePreset('pp-dot').swarmTier, 'dot');
  assert.equal(describePreset('pp-self-audit').transport, 'ptc');
  assert.equal(describePreset('toString'), null);
  assert.equal(describePreset('constructor'), null);

  assert.throws(() => resolveScenarioPreset({ mode: 'unknown-mode' }), RangeError);
  assert.throws(() => resolveScenarioPreset({ mode: 'build', writeAccess: 'workspace-batch', strictAudit: true }), RangeError);
  assert.throws(() => resolveScenarioPreset({ mode: 'build', strictAudit: true, minimalContext: true }), RangeError);
});

test('inspectRedactions catches env-prefixed, JSON-quoted, and non-HTTP URL secrets without ReDoS or double-counting', () => {
  const text = [
    'OPENAI_API_KEY=sk-testsecret1234567890',
    '{"password": "hunter2", "api_key": "mysecret999"}',
    'postgres://admin:pgpass@db.internal:5432/app',
    'redis://:redispass@127.0.0.1:6379/0',
  ].join('\n');
  const report = inspectRedactions(text);
  assert.equal(report.matchCount, 5);
  assert.doesNotMatch(report.redacted, /testsecret1234567890|hunter2|mysecret999|pgpass|redispass/);
  assert.doesNotMatch(JSON.stringify(report.matches), /testsecret1234567890|hunter2|mysecret999|pgpass|redispass/);

  // ReDoS guard: 10KB colon-heavy URL without '@' must finish quickly (<100ms)
  const t0 = Date.now();
  inspectRedactions('https://' + 'a:'.repeat(5000));
  assert.ok(Date.now() - t0 < 100);
});

test('selectCheckpointItems and diffCheckpoints align with real checkpoint schema and survive null/array inputs', () => {
  const older = {
    gitBranch: 'main',
    gitHead: 'aaa1111',
    nextStep: 'write tests',
    decisions: ['keep zero deps', 'use Node 24'],
    openRisks: ['Windows desktop untested'],
    modifiedFiles: [{ path: 'lib/runtime.js', summary: 'edit' }],
    swarmSnapshot: [{ id: 't1', status: 'completed' }],
  };
  const newer = {
    gitBranch: 'feat/hardening',
    gitHead: 'bbb2222',
    nextStep: 'run CI',
    decisions: ['keep zero deps', 'add CI workflow'],
    openRisks: [],
    modifiedFiles: [{ path: 'lib/runtime.js', summary: 'edit' }, { path: '.github/workflows/ci.yml', summary: 'add' }],
  };
  const picked = selectCheckpointItems(older, { decisions: [0], openRisks: [], modifiedFiles: [0] });
  assert.deepEqual(picked.decisions, ['keep zero deps']);
  assert.equal('filesTouched' in picked, false);
  assert.equal(selectCheckpointItems([], null), null);
  assert.deepEqual(selectCheckpointItems(older, null).decisions, older.decisions);

  const diff = diffCheckpoints(older, newer);
  assert.deepEqual(diff.modifiedFiles.added, ['.github/workflows/ci.yml']);
  assert.deepEqual(diffCheckpoints({ decisions: null }, { decisions: ['a'] }).decisions.added, ['a']);
});
