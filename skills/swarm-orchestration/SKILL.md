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

Use a short task board description because the runtime redacts it with a 300-character limit. Put the relevant background and acceptance criteria in the authorized task prompt. Omit secrets and conversation transcripts. Keep the dependency DAG small and write scopes disjoint. After `swarm_board.plan`, spawn an eligible task with `[pp-task:<id>]` in the description or the prompt's first nonblank line. Multiple candidates require a tag. `swarm_board.assign` is available to reserve a lease explicitly.

Writer scopes are canonical workspace paths. Use native file tools with absolute destinations. A leased writer uses native tool presentation to keep all file changes on the host’s scope-checked tool path. A PTC program can plan and assign in the same call. Let it return before spawning a writer using native tools. Shared manifests and lockfiles belong to the parent, and arbitrary shell execution is denied in scoped children because it cannot prove file scope. Wait for confirmed termination before releasing an active lease. Use the bounded wait result to review each completed or idle child’s summary before assigning follow-up work. A cancellation request is not termination.

Use `artifact_put`/`artifact_get` only for compact, redacted structured results. If a read-only child cannot see the scoped board, return a compact summary to its parent. When a separate verifier is assigned, have it check the same revision. Resolve unfinished tasks and verification gaps before finalizing.

If scout/worker model defaults are configured, omit route fields for routine work. For hard tasks, override with a Session-authorized native `provider` + `model` pair when those fields are available. Verifier and fork keep their native route. An unavailable default stops dispatch; never retry automatically on the parent model. Inspect `subagent_ops.list` for the observed route.

## Follow up with a child

Use native `send_message` for a follow-up within a continuable child's existing task and write scope. Use the exposed schema: with `agent_id`, pass the direct child's ID; with `agent`, use its name from `list_agents` if available, or a confirmed reachable session ID. If discovery is hidden, use only an already known valid recipient. Never guess or use the board task ID.

A delivery receipt means the inbox accepted the message, not that the child read it, replied, or finished. Look for the child's separate result and any required board verification before marking the task complete. In Dot, yield the conversation instead of waiting synchronously. A message cannot change a write lease; plan a new task or explicitly reassign work when the scope changes.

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

After that program returns, call the native `subagent_coder` tool with these arguments.

```js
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

The check starts in the workspace under the host’s read-only shell policy. `useTempDir: true` passes a disposable cache path outside the workspace to the native shell. DSH hosts that deny all writes in read-only mode still deny cache writes there. Run checks that need writable paths separately after writer leases close.

## Report and finalize

Use `swarm_board({ action: "drop", taskId, notes })` to discard an unneeded task with no edits or lease. Drop its dependents first.

A writer reports the actual file list and command results on its own task. Follow `self-audit-gate` when scheduling separate review. The verifier starts with the acceptance criteria and current changes, confirms that files stay inside the lease, and reports `passed` or `changes_requested` for a dependency at the revision it reviewed. The verifier’s clean exit confirms its receipt. A renewed edit invalidates evidence for the affected revision. After a restart, inspect quarantined leases and establish that their agents ended before release. Use `status` before `finalize` to distinguish completed, unverified, and still-active tasks.
