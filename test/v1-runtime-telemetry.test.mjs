import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSwarmTopology, extractTaskId, profilesFor } from '../lib/runtime-telemetry.js';

test('runtime-telemetry extracts task tags, resolves profiles, and builds swarm DAG topology', () => {
  assert.equal(extractTaskId({ description: 'Fix bug [pp-task:task-1]' }), 'task-1');
  assert.equal(extractTaskId({ prompt: '[pp-task:task-2]\nDetails' }), 'task-2');
  assert.throws(() => extractTaskId({ description: '[pp-task:a] [pp-task:b]' }), /ambiguous/);

  assert.deepEqual(profilesFor('pp-review'), ['readonly-strict']);
  assert.deepEqual(profilesFor('pp-swarm-auto'), ['interactive-standard', 'unattended-batch', 'self-audit-verified']);

  const topo = buildSwarmTopology({
    tasks: [
      { id: 'scout-1', role: 'scout', status: 'completed', deps: [] },
      { id: 'coder-1', role: 'coder', status: 'running', deps: ['scout-1'], writeScopes: ['src/a.js'] },
      { id: 'verify-1', role: 'verifier', status: 'pending', deps: ['coder-1'] },
    ],
    leases: [{ taskId: 'coder-1', writeScopes: ['src/a.js'] }],
  });
  assert.deepEqual(topo.edges, [
    { from: 'scout-1', to: 'coder-1' },
    { from: 'coder-1', to: 'verify-1' },
  ]);
  assert.deepEqual(topo.summary, {
    total: 3,
    running: 1,
    completed: 1,
    failed: 0,
    activeLeases: 1,
    verified: 0,
  });
  assert.equal(topo.nodes[1].activeLease, true);
});
