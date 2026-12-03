---
name: swarm-orchestration
description: "Scoped swarm orchestration"
whenToUse: "分级蜂群 DAG 与写范围 / scoped swarm"
when_to_use: "分级蜂群 DAG 与写范围 / scoped swarm"
---

# Scoped swarm orchestration

## Decide whether to delegate

Decide before planning or reserving write tasks. Keep discussion, planning and evaluation read-only until the user authorizes implementation. Handle small, clear changes directly. Give a single writer ownership of a user operation across its entry points. If shared behavior or an interface is unsettled, resolve it before starting parallel writes. Each parallel work package needs a defined behavior, an independent write boundary and acceptance criteria it can satisfy within the existing permissions. Use read-only investigation to resolve missing information.

Use the current preset's capabilities. These modes are recommendations when choosing a preset.

| Situation | Approach |
| --- | --- |
| Copy edit, local fix or one user operation | One writer. `pp-build` is suitable for daily work, with read-only exploration as needed. |
| Research or diagnosis | Read-only investigation. Use a Scout if it helps. |
| Independent write scopes | Lite. Agree on shared acceptance criteria and have the parent check the integrated behavior. Lite has no dedicated verifier. |
| Independent write scopes and a need for separate review | Full. Choose only the roles each task needs. |
| Auto is missing a prerequisite | Follow the existing unattended stop and `blocked` rules. Record the missing information for handoff. |

If the split proves unworkable, stop dispatching new tasks and preserve the evidence and lease state. `swarm_board.plan` adds tasks and validates dependencies. Keep existing work within its authorized scope and confirm native termination before releasing an active lease. If safe reassignment is unavailable, report the blocker or leave a handoff.

## Describe and assign work

Make the handoff short enough for the delegate to follow and specific enough to verify. For example:

```text
[Goal] Reuse the same Dot session from the sidebar and the blank session page.
[Out of scope] Changes to ordinary sessions, defaults or permissions.
[Boundary] Follow the task board lease. Report any need to cross it.
[Acceptance] Capture the session IDs from both entry points. They must match, and the ordinary session count must stay the same.
```

Use a short task board description because the runtime redacts it with a 300-character limit. Put the relevant background and acceptance criteria in the authorized task prompt. Omit secrets and conversation transcripts. Keep the dependency DAG small and write scopes disjoint. Reserve a task with `swarm_board.assign` before spawning its delegate. Put the returned `spawnPrefix` anywhere in the description or on the prompt's first nonblank line when the description has no tag. Conflicting IDs are rejected.

Writer scopes are canonical workspace paths. Use native file tools with absolute destinations. A leased writer uses native tool presentation to keep all file changes on the host’s scope-checked tool path. For coordinators that start in PTC, planning writes switches them to native tools for the rest of the session. Let the planning program return before assigning a writer. Shared manifests and lockfiles belong to the parent, and arbitrary shell execution is denied in scoped children because it cannot prove file scope. Wait for confirmed termination before releasing an active lease. Use the bounded wait result to review each completed or idle child’s summary before assigning follow-up work. A cancellation request is not termination.

Use `artifact_put`/`artifact_get` only for compact, redacted structured results. If a read-only child cannot see the scoped board, return a compact summary to its parent. When a separate verifier is assigned, have it check the same revision. Resolve unfinished tasks and verification gaps before finalizing.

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

A writer reports the actual file list and command results on its own task. Follow `self-audit-gate` when scheduling separate review. The verifier starts with the acceptance criteria and current changes, confirms that files stay inside the lease, and reports `passed` or `changes_requested` for a dependency at the revision it reviewed. The verifier’s clean exit confirms its receipt. A renewed edit invalidates evidence for the affected revision. After a restart, inspect quarantined leases and establish that their agents ended before release. Use `status` before `finalize` to distinguish completed, unverified, and still-active tasks.
