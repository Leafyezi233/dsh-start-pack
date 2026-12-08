import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSwarmTopology, extractTaskId, profilesFor } from '../lib/runtime-telemetry.js';

test('runtime-telemetry matches real swarm.snapshotFor fields (dependsOn/verified) and handles edge inputs', () => {
  assert.equal(extractTaskId({ description: 'Fix bug [pp-task:task-1]' }), 'task-1');
  assert.equal(extractTaskId({ prompt: '[pp-task:task-2]\nDetails' }), 'task-2');
  assert.throws(() => extractTaskId({ description: '[pp-task:a] [pp-task:b]' }), /ambiguous/);

  assert.deepEqual(profilesFor('pp-review'), ['readonly-strict']);
  assert.deepEqual(profilesFor('pp-swarm-auto'), ['interactive-standard', 'unattended-batch', 'self-audit-verified']);

  // Matches real swarm.snapshotFor(): dependsOn + boolean verified
  const topo = buildSwarmTopology({
    tasks: [
      { id: 'scout-1', role: 'scout', status: 'completed', verified: true, dependsOn: [] },
      { id: 'coder-1', role: 'coder', status: 'running', verified: false, dependsOn: ['scout-1', 'missing-dep', 'coder-1'], writeScopes: ['src/a.js'] },
      { id: 'dropped-1', role: 'coder', status: 'dropped', dependsOn: [] },
      null,
    ],
    leases: [{ taskId: 'coder-1', writeScopes: ['src/a.js'] }, { taskId: 'coder-1', writeScopes: ['src/b.js'] }],
  });
  assert.deepEqual(topo.edges, [{ from: 'scout-1', to: 'coder-1' }]);
  assert.deepEqual(topo.danglingEdges, [{ from: 'missing-dep', to: 'coder-1' }]);
  assert.deepEqual(topo.nodes[1].writeScopes, ['src/a.js', 'src/b.js']);
  assert.deepEqual(topo.summary, {
    total: 2,
    running: 1,
    completed: 1,
    failed: 0,
    activeLeases: 1,
    verified: 1,
    hasCycle: false,
    danglingEdgeCount: 1,
  });

  // Cycle detection + null input safety
  const cyclic = buildSwarmTopology({
    tasks: [
      { id: 'a', dependsOn: ['b'] },
      { id: 'b', dependsOn: ['a'] },
    ],
  });
  assert.equal(cyclic.summary.hasCycle, true);
  assert.equal(buildSwarmTopology(null).summary.total, 0);
});
