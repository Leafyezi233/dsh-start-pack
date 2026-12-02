---
name: swarm-orchestration
description: "Scoped swarm orchestration"
whenToUse: "分级蜂群 DAG 与写范围 / scoped swarm"
when_to_use: "分级蜂群 DAG 与写范围 / scoped swarm"
---

# Scoped swarm orchestration

Choose scout for read-only exploration, lite for independent coding partitions, full for independent verification, auto for unattended engineering. Keep dependency DAGs small and avoid overlapping directory/file scopes. Reserve a task with `swarm_board.assign` before spawning its delegate. Put the returned `spawnPrefix` anywhere in the description or on the prompt's first nonblank line when the description has no tag. Conflicting IDs are rejected.

Writer scopes are canonical workspace paths. Use native file tools with absolute destinations. A leased writer uses native tool presentation to keep all file changes on the host’s scope-checked tool path. The parent begins in PTC. Planning writes switches it to native tools for the rest of that session. Let the planning program return before assigning a writer. Shared manifests and lockfiles belong to the parent, and arbitrary shell execution is denied in scoped children because it cannot prove file scope. Wait for confirmed termination before releasing an active lease. Use the bounded wait result to review each completed or idle child’s summary before assigning follow-up work. A cancellation request is not termination.

Use `artifact_put`/`artifact_get` only for compact, redacted structured results. If a read-only child cannot see the scoped board, return a compact summary to its parent. Verifiers report independent evidence; do not finalize with unfinished tasks or unverified modifications.

## Worked example

Suppose a feature changes a parser and adds tests in separate directories. First survey the entry point and choose a small task graph. Assign the parser task only after its dependencies are complete.

```js
await tools.swarm_board({
  action: "plan",
  tasks: [
    { id: "parser", role: "coder", writeScopes: ["src/parser"] },
    { id: "parser-review", role: "verifier", dependsOn: ["parser"] },
  ],
});
```

After that program returns, call the native tools in sequence. These are the arguments for `swarm_board` and then `subagent_coder`.

```js
({ action: "assign", taskId: "parser" });
({
  description: "Handle empty input [pp-task:parser]",
  prompt: "Change only src/parser. Preserve existing parsing behavior. Record exact files and test outcomes.",
});
```

Use the available delegation schema for optional background and model fields. Check board status before retrying a failed spawn. An assigned lease may already be claimed by a concurrent call. After a clean worker exit, assign the verifier task and ask it to review the actual diff against the worker’s lease.

## Verification inside a lease

A live coder, fork writer or verifier can run a check with the board. Verifiers keep their native read-only policy and report their conclusion separately.

```js
const check = await tools.swarm_board({
  action: "verify",
  command: "node --test test/parser.test.mjs",
});
inspect({ ok: check.ok, exitCode: check.exitCode });
```

The check starts in the workspace and runs through the host’s read-only shell policy. If it needs to write caches or generated files, report that requirement. The parent can run an appropriate check after active writer leases close. Keep that outcome separate from any earlier read-only check.

## Report and finalize

A writer reports the actual file list and command results on its own task. A verifier reads the change, confirms that files stay inside the lease, and reports `passed` or `changes_requested` for a dependency at the revision it reviewed. The verifier’s clean exit confirms its receipt. A renewed edit invalidates evidence for the affected revision. After a restart, inspect quarantined leases and establish that their agents ended before release. Use `status` before `finalize` to distinguish completed, unverified, and still-active tasks.
