---
name: ptc-run-code-patterns
description: "PTC orchestration patterns"
whenToUse: "PTC run_code 并行与蒸馏 / batch orchestration"
when_to_use: "PTC run_code 并行与蒸馏 / batch orchestration"
---

# PTC run_code patterns

For independent file reads and searches, use one `run_code` call with bounded concurrency. Return a concise array of `{path, line, finding}` records rather than whole files. Serialize dependent writes, and preserve native read-before-edit checks.

Inspect binding schemas before invoking optional tools. A PTC binding follows the same native sandbox and guard rules as a direct call. Never use `run_code` to bypass a denied write.

Use `subagent_ops.wait` for a bounded wait instead of repeated unbounded polling. Keep a compact failure list with relevant error codes. If a binding is absent, report the unavailable capability; do not invent another tool.
