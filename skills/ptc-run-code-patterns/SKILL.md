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

## Read and compare

Use the bindings declared in the current program schema. This example assumes the native `read` binding exposes `file_path`. Give the outer call a description such as “Compare the two plugin entry points”.

```js
const paths = ["lib/index.js", "lib/runtime-tools.js"];
const results = await Promise.allSettled(
  paths.map(file_path => tools.read({ file_path })),
);
for (const [index, result] of results.entries()) {
  if (result.status === "rejected") {
    inspect({ path: paths[index], status: "read failed", reason: String(result.reason) });
    continue;
  }
  const value = result.value;
  inspect({ path: paths[index], fields: Object.keys(value ?? {}) });
}
```

After seeing the actual result shape, narrow the next read or inspect a small portion of the returned content. Keep source excerpts short and include the path and line references that support each conclusion. For dozens of files, use batches with three to five outstanding reads and request less content per file. Report failed paths alongside successful ones.

## Choose a tool boundary

- Searches that merely read repository sources can run independently. Generate a stable list of paths before adding more work.
- A write depends on the observed version and the selected scope. Re-read after an observation or stale-version error before trying the smallest intended change again.
- If a binding is missing in one preset, inspect that preset’s actual tool catalog. Host availability, permission mode, and mounted plugins can differ between sessions.
- If an outer `run_code` request fails before calling any tools, record the transport error separately from tool failures. A read-only review preset requires the native read-only permission for its program transport.

## Return a usable result

A compact verification summary can contain the inspected path, what was checked, the tool result or exit status, and a remaining gap. A result from a read that only exposed a field list describes the schema shape. It gives no evidence about the contents of the file. When a teammate consumes your output, include enough information to reproduce the same read and confirm the relevant line.
