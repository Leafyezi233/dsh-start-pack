---
name: dsh-bundle-packaging
description: "DSH bundle packaging"
whenToUse: "Cordis 插件打包与预设同步 / package checks"
when_to_use: "Cordis 插件打包与预设同步 / package checks"
---

# DSH bundle packaging

Keep runtime dependencies empty. Use Node.js 24 ESM in host modules and the classic module loader in the browser. Match the package name, client module ID, plugin row ID and namespace. Do not introduce React DOM or a build step.

Use `npm run presets:write` after editing declarations, then `npm run presets:check`. Inspect generated patch rows for native sandbox and filesystem composition. No `isolate.fs` or local filesystem replacement. Validate optional host capabilities against the installed DSH release, not the master branch.

Run `npm test`, `npm run test:host`, the browser smoke and `npm pack --dry-run`. Inspect the packed files and runtime byte budgets. A passing isolated test is not a passing native integration test.
