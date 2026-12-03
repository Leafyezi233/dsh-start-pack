---
name: self-audit-gate
description: "Verified delivery gate"
whenToUse: "自审核验证证据与变更失效 / verified delivery"
when_to_use: "自审核验证证据与变更失效 / verified delivery"
---

# Self-audit gate

List changed files and the smallest commands that validate their behavior. Run relevant tests after the last modification; a failed or stale command does not satisfy the gate. Shell scripts can change files, so do not assume all successful commands are read-only verification.

When the current workflow calls for independent review, give the read-only verifier the contract and changed paths. It can run `swarm_board.verify` in the host's read-only shell. Have it report `passed` or `changes_requested` on the swarm dependency or `parent-verification` in `pp-self-audit`. The report is confirmed after clean termination.

If the host cannot prove verification, report the incomplete gate. Strict mode blocks completion; warning mode reports the outstanding risk; neither turns a missing check into a passing result.

## Establish the revision to verify

Collect the intended files and the smallest checks that cover them. Read-only inspections such as `git status --short` and `git diff --stat` help confirm the change set. Run the behavior check after the last modification. Examples include `node --test test/parser.test.mjs`, `pnpm test -- parser`, or `tsc --noEmit` when type validation is the stated requirement.

If the check fails, keep the first useful error and exit status. Find the failing prerequisite or behavior, make the smallest correction, and rerun the check. Keep earlier successful evidence for unaffected checks. If a later edit changes a checked path, mark the earlier outcome stale even if the test command remains the same.

## Work through the gate

| Observation | Action |
| --- | --- |
| No modifications | Report the inspected paths and any checks run. |
| Success on the current revision | Record the command, outcome, and which behavior it proved. |
| A change landed while the test was running | Wait for the new revision to settle and run the check again. |
| A native shell is unavailable | Record the host error. Keep independently verified results separate. |
| A test reports zero matching cases | Fix the filter or run the intended suite before claiming coverage. |

When the host requests verification at the end of a turn, resume the relevant check on the current revision. If a real prerequisite remains unavailable, report that specific gap. Changing the approval profile or making up a passing command does not provide evidence.

## Independent review

Independent review means a separate verification role checking the same revision. The roles may use the same model and evidence sources. Give the verifier the intended behavior and exact write scope. Ask it to read the acceptance criteria and actual diff, find the user-facing entry point or real caller, and then read the implementer's conclusions and known checks. For example, a parser change can pass its unit test while a CLI caller still supplies legacy input. The verifier can flag that with a source location and a small test case.

For each acceptance item, record the source paths inspected, the commands actually run and their results, and the behavior observed from the user entry point. Mark an evidence type as not applicable when the contract does not require it. Record missing, blocked, failed, stale and zero-match checks accurately. If required evidence is missing, report the specific gap and leave that acceptance item unverified.

```text
A1. The sidebar and blank session page open the same Dot session.
Static inspection — Both entry points use the same session route in lib/client.js.
Commands — None ran on this revision.
User entry point — Unverified. The environment has no browser.
Conclusion — The source paths agree. The browser acceptance item remains unverified.
```

Use `unverified` in the delivery report. The board still accepts only its existing verdicts. Base a `changes_requested` report on an actual finding or a specific unmet acceptance criterion. A `verify` command result and a `report` verdict are separate records. Cite the command and outcome only when you have that evidence, and keep the existing gate when a required check is missing.
