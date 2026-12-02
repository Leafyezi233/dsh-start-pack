# DSH Powerpack

[中文](#中文) · [English](#english)

## 中文

DSH Powerpack 为 DeepSeek Harness 提供五档工作预设、十二个按需加载的技能和权限诊断面板。宿主提供工具、权限、审批和沙箱。安装后在新会话中选择预设，并用 `/permission` 选择对应权限。

| 预设 | 工作方式 | 推荐权限 |
| --- | --- | --- |
| `pp-build` | 日常编码和验证，支持只读勘察子代理 | `workspace-write` |
| `pp-review` | 只读审查和资料调研 | `read-only` 或 `readonly-batch` |
| `pp-batch` | 无人值守的编码、测试与目标推进 | `workspace-batch` |
| `pp-delegate` | 并行只读勘察，按不重叠的写入范围委派工作 | `workspace-write` |
| `pp-brief` | 精简工具目录，适合短任务和稳定前缀 | 按需，通常用 `workspace-write` |

在 DSH CLI 的 Web profile 中，可从本地检出的包安装。将路径换成实际位置，并确保 `pnpm` 在 PATH 中。首次安装可选择一个独立 profile 验证配置和权限。

```sh
dsh plugin --profile web add 'link:/absolute/path/to/dsh-start-pack'
dsh --profile web
```

在 DSH Desktop 中，先打开应用以初始化 profile，再用桌面版提供的插件管理入口安装本地包。插件详情页可查看压缩仲裁、技能数和最近的权限及沙箱事件。审计窗口驻留在本次宿主进程中。用户及项目同名技能优先于内嵌技能。

`pp-review` 的 PTC 仅在当前会话使用 OS 只读沙箱时可执行。请为该会话选择 `read-only` 或 `readonly-batch`。新版 DSH 通过宿主的子代理预设选择接口，让 `subagent_explore` 使用 `pp-review`。控制台中的可选 Explore 开关只影响旧式委派的附加降权，`pp-review` 子会话始终使用只读沙箱。包内补丁启用原生先读后改门禁，同时保留 profile 自有覆盖的优先级。

## English

Powerpack adds five workflow presets, twelve on-demand skills, and a permission diagnostics panel. It uses the host's filesystem, approval policy, sandbox and permissions. Choose a preset when starting a session and use `/permission` to select the corresponding permission profile from the table above.

Install the local checkout into the CLI web profile with `dsh plugin --profile web add 'link:/absolute/path/to/dsh-start-pack'` and start it with `dsh --profile web`. The CLI plugin manager requires `pnpm` on PATH. In Desktop, initialize its profile by opening the application and use the installation's plugin manager.

### Development

Use Node.js 24 for development and tests. The bundle requires no compilation and ships with no runtime dependencies. The test-only YAML parser validates the patch files, and the pinned DeepSeek-V3.2 tokenizer measures the skill budgets. The DSH host provides the peer packages.

```sh
npm ci --legacy-peer-deps
npm test
npm run build
npm pack --dry-run
```

Run the profile integration test against a separate CLI install. It creates an isolated Web profile, links the bundle and starts a loopback listener on an ephemeral port.

```sh
npm install --prefix /tmp/powerpack-dsh --no-audit --no-fund @deepseek-ai/dsh@0.2.0-rc.2
npm run test:host -- /tmp/powerpack-dsh
```

An optional third argument after the DSH installation prefix and bundle directory selects an installed `billion-context` bundle. Pass `off` or `active` as the fourth argument to check the arbitration path. The active probe runs the real upstream plugin with a local manifest fixture. It checks compaction registration without sending a model request.

The profile probe also exercises both delegation tracks through a scripted model adapter. The worker runs its Node test when the host shell sandbox is usable. A host with no usable shell sandbox is checked for denial and reported as unavailable.

The optional browser check uses a separate Playwright installation and can accept a local Chromium executable.

```sh
node test/integration/client-browser.mjs /tmp/powerpack-dsh /path/to/playwright-install /path/to/chromium
```

For desktop acceptance, use an isolated profile or get approval before modifying an existing one. Confirm the plugin panel loads, switch through all five presets and both batch permissions, and verify the native high-risk confirmation. Compare child sandbox modes and the edit-before-read behavior. Measure cache performance in a real session with at least 15 turns per measured preset, in `pp-build` and `pp-brief`, including a compaction and a permission switch. In `/acp-cache`, check for a prefix hit rate of at least 95% and a compaction recomputation cost of at most 2%. Confirm that the system prompt has the same SHA-256 before and after the permission switch.
