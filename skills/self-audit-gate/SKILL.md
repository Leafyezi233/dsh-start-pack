---
name: self-audit-gate
description: "Verified delivery gate"
whenToUse: "自审核验证证据与变更失效 / verified delivery"
when_to_use: "自审核验证证据与变更失效 / verified delivery"
---

# Self-audit gate

List changed files and the smallest commands that validate their behavior. Run relevant tests after the last modification; a failed or stale command does not satisfy the gate. Shell scripts can change files, so do not assume all successful commands are read-only verification.

For swarm work, assign an independent read-only verifier after a writer finishes. Give the verifier the task contract, actual paths and observed command outcomes. Have it report `passed` or `changes_requested` based on evidence. A writer must not impersonate the verifier.

If the host cannot prove verification, report the incomplete gate. Strict mode blocks completion; warning mode reports the outstanding risk; neither turns a missing check into a passing result.
