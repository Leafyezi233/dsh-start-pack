---
name: swarm-orchestration
description: "Scoped swarm orchestration"
whenToUse: "分级蜂群 DAG 与写范围 / scoped swarm"
when_to_use: "分级蜂群 DAG 与写范围 / scoped swarm"
---

# Scoped swarm orchestration

Choose scout for read-only exploration, lite for independent coding partitions, full for independent verification, auto for unattended engineering. Keep dependency DAGs small and avoid overlapping directory/file scopes. Reserve a task using `swarm_board.assign` before invoking the matching native delegate; the draft adapter requires a description beginning `[pp-task:<id>]` so concurrent launches bind deterministically.

Writer scopes are canonical workspace paths. Use native file tools with absolute destinations. Shared manifests and lockfiles belong to the parent, and arbitrary shell execution is denied in scoped children because it cannot prove file scope. Wait for termination before releasing an active lease. A cancellation request is not termination.

Use `artifact_put`/`artifact_get` only for compact, redacted structured results. If a read-only child cannot see the scoped board, return a compact summary to its parent. Verifiers report independent evidence; do not finalize with unfinished tasks or unverified modifications.
