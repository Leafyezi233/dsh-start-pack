---
name: sandbox-permission-guide
description: "Native sandbox and policy"
whenToUse: "DSH 只读沙箱与权限排障 / native policy"
when_to_use: "DSH 只读沙箱与权限排障 / native policy"
---

# Native sandbox and permission guide

Read-only roles require the actual host sandbox policy to resolve to `read-only`; do not substitute a prompt instruction for the OS boundary. SideChat additionally needs `approval: never`. Never escalate a read-only PTC transport.

`FS_NOT_OBSERVED` or `FS_STALE_VERSION` means re-read the target and confirm the current version. Keep native observation enabled if its dynamic switch cannot be verified. A denied write must not be retried through shell, an alternative filesystem or a different sandbox.

When Windows ACL runner errors occur, check the native diagnostic, record only the error category, and avoid exposing private paths or command output. Do not disable the sandbox as a workaround.
