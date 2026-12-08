import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffCheckpoints, inspectRedactions, selectCheckpointItems } from '../lib/cross-session.js';
import { describePreset, resolveScenarioPreset } from '../lib/preset-composer.js';

test('preset-composer maps high-level intent dimensions to canonical pp-* presets', () => {
  assert.equal(resolveScenarioPreset({ mode: 'chat', writeAccess: 'read-only' }).preset, 'pp-chat');
  assert.equal(resolveScenarioPreset({ mode: 'build', writeAccess: 'workspace-write' }).preset, 'pp-build');
  assert.equal(resolveScenarioPreset({ mode: 'build', writeAccess: 'workspace-write', strictAudit: true }).preset, 'pp-self-audit');
  assert.equal(resolveScenarioPreset({ mode: 'build', writeAccess: 'workspace-write', minimalContext: true }).preset, 'pp-brief');
  assert.equal(resolveScenarioPreset({ mode: 'build', writeAccess: 'workspace-batch' }).preset, 'pp-batch');
  assert.equal(resolveScenarioPreset({ mode: 'review' }).preset, 'pp-review');
  assert.equal(resolveScenarioPreset({ mode: 'architect' }).preset, 'pp-architect');
  assert.equal(resolveScenarioPreset({ mode: 'dot' }).preset, 'pp-dot');
  assert.equal(resolveScenarioPreset({ mode: 'swarm', writeAccess: 'read-only' }).preset, 'pp-swarm-scout');
  assert.equal(resolveScenarioPreset({ mode: 'swarm', writeAccess: 'workspace-write', swarmTier: 'lite' }).preset, 'pp-swarm-lite');
  assert.equal(resolveScenarioPreset({ mode: 'swarm', writeAccess: 'workspace-write', strictAudit: true }).preset, 'pp-swarm-full');
  assert.equal(resolveScenarioPreset({ mode: 'swarm', writeAccess: 'workspace-batch' }).preset, 'pp-swarm-auto');

  const legacy = describePreset('pp-delegate');
  assert.equal(legacy.deprecated, true);
  assert.equal(legacy.replacement, 'pp-swarm-lite');
});

test('inspectRedactions reports categories and line numbers without leaking raw secrets', () => {
  const secretToken = 'sk-testsecret1234567890';
  const text = `line1 ok\napi_key=${secretToken}\nhttps://alice:topsecret@example.com/repo`;
  const report = inspectRedactions(text);
  assert.equal(report.matchCount >= 2, true);
  assert.doesNotMatch(report.redacted, /topsecret|testsecret1234567890/);
  assert.doesNotMatch(JSON.stringify(report.matches), /topsecret|testsecret1234567890/);
  assert.ok(report.matches.some((m) => m.category === 'key-value-secret' && m.line === 2));
  assert.ok(report.matches.some((m) => m.category === 'url-credentials' && m.line === 3));
});

test('selectCheckpointItems and diffCheckpoints support cherry-picking and timeline comparison', () => {
  const older = {
    gitBranch: 'main',
    gitHead: 'aaa1111',
    nextStep: 'write tests',
    decisions: ['keep zero deps', 'use Node 24'],
    openRisks: ['Windows desktop untested'],
    filesTouched: [{ path: 'lib/runtime.js', summary: 'edit' }],
  };
  const newer = {
    gitBranch: 'feat/hardening',
    gitHead: 'bbb2222',
    nextStep: 'run CI',
    decisions: ['keep zero deps', 'add CI workflow'],
    openRisks: [],
    filesTouched: [{ path: 'lib/runtime.js', summary: 'edit' }, { path: '.github/workflows/ci.yml', summary: 'add' }],
  };
  const picked = selectCheckpointItems(older, { decisions: [0], openRisks: [] });
  assert.deepEqual(picked.decisions, ['keep zero deps']);
  assert.deepEqual(picked.openRisks, []);

  const diff = diffCheckpoints(older, newer);
  assert.equal(diff.branchChanged, true);
  assert.equal(diff.headChanged, true);
  assert.deepEqual(diff.decisions.added, ['add CI workflow']);
  assert.deepEqual(diff.decisions.removed, ['use Node 24']);
  assert.deepEqual(diff.openRisks.removed, ['Windows desktop untested']);
  assert.deepEqual(diff.filesTouched.added, ['.github/workflows/ci.yml']);
});
