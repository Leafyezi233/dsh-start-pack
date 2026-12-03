# DSH Powerpack v1

A zero-build, zero-third-party-runtime-dependency capability pack for DeepSeek Harness (DSH) / Node.js 24. This alpha is a development preview. Use a disposable DSH profile while evaluating it.

中文说明见下方。The plugin uses DSH's own tools, permission policies, sandbox and session lifecycle, not a substitute filesystem or sandbox.

## Presets

| Preset | Transport | Recommended permission | Purpose |
|---|---|---|---|
| `pp-chat` | native | read-only | Default for new conversations, with workspace reading, images, web and skills |
| `pp-build` | PTC | workspace-write | Daily development and read-only exploration |
| `pp-review` | PTC | read-only / readonly-batch | Strict read-only review |
| `pp-architect` | PTC | read-only | Architecture exploration and planning |
| `pp-self-audit` | Native for strict coding | workspace-write | Revision-bound verification |
| `pp-batch` | PTC | workspace-batch | Unattended Goal-driven work |
| `pp-brief` | native | workspace-write | Minimal catalog and stable context |
| `pp-swarm-scout` | PTC | readonly-batch | Up to six scouts |
| `pp-swarm-lite` | PTC | workspace-write | Up to three scouts and two coders |
| `pp-swarm-full` | PTC | workspace-write | Up to four scouts, three coders and two verifiers |
| `pp-swarm-auto` | PTC | workspace-batch | Full swarm with unattended Goal loop |
| `pp-dot` | Native for strict coding | workspace-write | Persistent assistant with up to four scouts, two coders and two verifiers |

`pp-delegate` remains a v0.1 compatibility preset; prefer `pp-swarm-lite`. The numeric configuration ceilings further limit the per-preset quotas. A swarm coordinator starts in PTC mode. Planning writer tasks selects native tools for the rest of that session so workspace writes can be checked against active leases. After planning from PTC, let that program finish before assigning writers. Strict self-audit uses native tools when the session can write and accepts only non-escalating read-only program transport. In PTC, use `run_code` for bounded parallel reads and compact evidence, not raw log dumps.

## Install / develop

Use Node.js 24 and `pnpm`. This prerelease targets DSH **0.2.0-rc.2** (SideChat off by default; a loopback-only local opt-in is available) and **0.2.1-rc.5** (native owner authentication supports SideChat). Other DSH builds are not covered by this release. From the repository root, link the bundle into a Web profile and start DSH.

```sh
dsh plugin --profile web add "link:$PWD"
dsh --profile web --no-open
```

Open the URL printed by DSH. In **Plugins**, open Powerpack to check the active compaction mode and bundled skill count. Start a new session to choose a `pp-*` preset. For an isolated evaluation, set `DSH_HOME` to a fresh directory before running both commands.

### Optional companion Web search

Powerpack does not install or configure a search provider. Its status panel distinguishes installed entries, enabled entries and the provider indicated by the profile. For SearXNG it checks whether the settings or `SEARXNG_URL` provide a valid HTTP(S) address. It never sends a query, tests reachability, or exposes the address or credentials. To opt in, choose one compatible companion:

- [Search Aggregation](https://github.com/chendefine/dsh-web-search-aggregation): `dsh plugin --profile web add dsh-web-search-aggregation`. Anonymous search availability and limits depend on the upstream source; explicit API-backed sources may need their own credentials.
- [SearXNG](https://github.com/chinng-inta/dsh-web-search-searxng): `dsh plugin --profile web add dsh-web-search-searxng`. Configure a trusted SearXNG instance that enables JSON results; queries go to that instance.

Restart or recompose after installing. If a bundle pins another provider or several providers are eligible, explicitly select the installed provider in your own `profiles/web/cordis.patch.yml`. For example, with Search Aggregation and the Playwright **fetch** companion both installed:

```yaml
- id: web
  config:
    searchProvider: aggregated
    fetchProvider: playwright
```

Use `searxng` instead of `aggregated` for the SearXNG companion. Omit the Playwright setting if it is not installed. Back up the profile's `cordis.patch.yml` before upgrading. Restart after replacing the Powerpack package. To roll back, restore the previous Powerpack package and restart; the existing provider and compaction overrides can stay in place.

### Development checks

```sh
npm ci --legacy-peer-deps
npm run presets:check
npm test
npm run test:host -- /path/to/standalone-dsh-install
npm pack --dry-run
```

`npm run presets:write` regenerates the YAML from `scripts/sync-presets.mjs`; do not edit the generated YAML individually. The frontend is a classic script loaded by `window.__ModuleLoader__`, importing only React and its JSX runtime.

The host harness covers the shipped presets and SideChat with an offline model fixture (including failure/retry on rc.5). For Chromium UI and upgrade/rollback checks, run:

```sh
node test/integration/client-browser.mjs /path/to/dsh /path/to/playwright-core-prefix /path/to/chromium
node test/integration/web-upgrade.mjs /path/to/dsh /path/to/unpacked-baseline /path/to/unpacked-candidate /path/to/chromium
```

The upgrade harness needs SearXNG 0.5.1, Playwright fetch 0.2.23 and billion-context 0.1.218 in the standalone DSH installation's `node_modules`. It starts a disposable profile, uses local deterministic search/HTML/manifest responses, and exercises the actual search and fetch tools. No upstream search service, model billing, or live compression is involved.

## Context and continuity

The default 200,000-token budget warns at 75% and checkpoints at 82%. The plugin prefers `billion-context`, retaining `acp_status`, `compress`, `decompress`, and `search_context` when the host exposes them. Missing tools are surfaced in the dashboard. Native compression is disabled unless explicitly enabled as a fallback when billion-context is absent. Loader changes are probed at status/composition boundaries; a previously mounted native compressor may require recompose or a new session. These settings are not a hard model context limit, and no compression savings are promised without measuring the actual host.

`/pp-status` reports context, verification and capabilities; `/pp-swarm` displays the task board; `/pp-audit` lists recent guard events; `/pp-handoff` saves a project checkpoint; `/pp-resume` lists or injects a selected handoff. `session_recall` provides a scoped read-only list/get/search operation in configured presets. Project checkpoints live outside the workspace under `$DSH_HOME/powerpack/checkpoints` by default, retain up to 20 sessions per project, and contain bounded redacted evidence, not raw transcripts. `/pp-handoff --memory` additionally attempts a native version-checked update to an ignored, untracked `MEMORY.local.md` when the workspace has write permission. Unknown credentials may evade pattern redaction; never put secrets into shared artifacts or handoff notes.

## Swarms and verification

1. `swarm_board.plan` records a DAG with role, dependencies, and nonoverlapping write scopes.
2. `swarm_board.assign` reserves a task and returns `spawnPrefix`. Include it anywhere in the delegate's description or, if the description has no tag, on the prompt's first nonblank line. The runtime rejects conflicting tags and atomically claims and binds the reservation.
3. Scouts share compact artifacts via `artifact_put` / `artifact_get`. Coders use native tool presentation so the host can check each edit against its lease and can run test or type-check commands through the board’s `verify` action. `subagent_ops.wait` is a bounded barrier; `inspect`, `cancel`, `broadcast` are ownership checked.
4. A swarm verifier depends on the completed coder task. Swarm and `pp-self-audit` verifiers can run `swarm_board.verify` under the host's read-only shell policy. Report `passed` or `changes_requested` separately on the dependency or `parent-verification`. A pass is provisional until the verifier exits successfully, and a later overlapping write invalidates evidence.
5. Strict `finalize` / Goal completion requires completed, verified tasks. In self-audit presets, a native Stop hook steers at most three continuations and leaves an explicit blocked status if verification is missing. It cannot retract already-streamed text or guarantee the host will suppress an unverified final reply.

The writable delegation presets hide parent-only planning, Goal, user-question, recall and delegation tools from child catalogs. Guard denials identify the lease and allowed paths, task IDs awaiting assignment or the dirty files and tasks awaiting verification.

Task, artifact and lease snapshots use a native session-log projection when supported, with an atomic outside-workspace journal fallback. Replayed write leases are quarantined: no recovered lease grants write authority. Do not force-release an orphaned writer without confirmed native termination. A new clean session plus the project handoff is the conservative recovery path if ownership cannot be proved.

Native sandbox policy is the security boundary. Protected-path checks prevent common accidental edits and detect obvious literal protected paths in shell commands. General shell/interpreter programs cannot be proved safe by string inspection; a scoped writer can use `swarm_board({ action: "verify", command: "node --test" })` while its lease is active. The native shell runs that command in read-only mode and fails closed when a sandbox backend is unavailable. For suites that need to create artifacts, the parent can arrange a separate native validation run after writer leases are released. The guard is not a substitute for OS sandbox enforcement.

To override the host-wide native read-before-edit policy, configure the `fs-observation-policy` row in your DSH profile overlay.

## Image payload recovery

On a main-session model switch, Powerpack keeps the two most recent retained images in the request history by default. If a gateway still returns 413, Powerpack uses DSH’s native `image/offload` projection and retries with fewer retained images. Original files stay readable on disk. Recovery stops after five attempts for the same user message. Text-only 413 errors follow the normal host error path.

Configure the feature with `features.imagePayloadRecovery` and set `compaction.keepRecentImagesOnSwitch` to an integer from 0 to 20. A value of 0 enables recovery only after a 413. Image format conversion belongs to the attachment layer. For the LM Studio WebP compatibility issue, see the separate `pureexe/dsh-image-base64` community plugin.

## SideChat and settings

New conversations use **Chat** by default. Choose **Work** before sending a first message to enable a work preset. The dropdown shows three common presets and eight options under **More specialized and swarm modes**. In **Settings → DSH Powerpack**, select Chat, Work, or Remember last choice as the default for new sessions. Suggested prompts send directly to the main conversation and disappear after the first message.

Open **✦ Dot** from the sidebar or from a blank conversation. Every entry opens the same native session under the current `DSH_HOME`. Dot uses the current workspace when first opened from a conversation and its private workspace when opened without one. The conversation header displays the saved memory. Dot stores redacted notes, capped at 16 KiB, in `$DSH_HOME/powerpack/dot/memory.md` and retains them if its native session is deleted and recreated. Dot requires the same owner authentication or loopback-only compatibility setting as SideChat.

Open SideChat from **Settings → DSH Powerpack**, a Powerpack plugin page, or the conversation header. A bottom-right launcher appears when the header is unavailable and the host authorizes SideChat. Choose an active main session. The composer can follow its model or use an independent model from DSH's registered catalog. Switching a SideChat model starts a fresh read-only companion and preserves the unsent draft. Ask about progress, errors or risks, or use **Draft steer prompt** to prepare a short correction. Copy the reply to paste it manually into the main session. Press Enter to send, Shift+Enter to add a line, or Escape to close the drawer. It creates a separate read-only agent, requires authenticated owner RPC and native `approval: never`, mirrors compact progress and live text, and never writes main-session messages or modifies the main prompt. Hosts without native owner principals leave SideChat unavailable unless the loopback-only legacy opt-in is enabled (Settings → DSH Powerpack → Allow legacy local SideChat. The configuration key is `features.allowLegacyLocalSideChat`). That opt-in never overrides a real non-owner principal and is refused on a non-loopback listener. Closing disposes the companion. Idle companions expire after 15 minutes. When following the main session, the next question after a main-model change uses a fresh companion. An explicit SideChat model stays on its chosen route.

The Settings section, bundle page, row configuration, and official DSH Powerpack page share one settings form. Each keeps the core controls visible and groups compression, features, guardrails and swarm quotas under Advanced settings. The audit card filters policy, image recovery and native permission events by category. On the Settings, bundle and row surfaces, these diagnostics are collapsed by default. Native restrictions are refreshed at safe request boundaries for already-mounted tools. Enabling a plugin that was omitted at initial composition requires a new session or supported native recompose. Memory/project instructions are composition-time filters; permission switches do not intentionally rewrite static Powerpack contract text.

## 中文说明

本预发布版支持 DSH 0.2.0-rc.2 和 0.2.1-rc.5、Node.js 24，提供 13 档预设、200K 上下文水位、分级护栏、蜂群任务板和只读 SideChat。大多数预设默认使用 PTC。Chat、严格自审核编码、签发写租约的主控及编码子代理使用原生工具呈现。运行时依赖宿主文件系统和沙箱，无第三方依赖。

- 安装前确认 `dsh` 与 `pnpm` 在 PATH 中。进入仓库根目录后执行上方两条命令，在 Web 的插件页确认 Powerpack 已加载，再在新会话选择预设。左下角「设置」里的 DSH Powerpack 与插件页共用同一份配置。
- 新会话默认进入只读 Chat。首条消息前可切到工作模式，展开三档常用和八档专项预设。设置页可以改用工作模式或记住上次选择。点击推荐问题会直接发送至当前会话。
- 侧栏和空白页的 Dot 入口打开同一条持续会话。首次从对话内打开时使用当前工作区，从无工作区的侧栏打开时使用私有工作区。可在 Dot 顶栏查看脱敏后的长期记忆，最多 16 KiB。删除 Dot 会话后，再打开会保留已有记忆。Dot 沿用下文的 owner 鉴权及本机兼容设置。
- 默认优先 `billion-context`：150K 预警、164K 自动检查点，原生兜底需明确开启。工具缺失时面板显示，不能把未知遥测当成真实数值。
- 蜂群先登记 DAG，再签发互斥写范围。派发时用 `assign` 返回的 `spawnPrefix` 绑定任务。独立核验员可通过 `swarm_board.verify` 在宿主只读沙箱中执行检查，再单独提交报告。核验报告在正常退出后确认，重叠修改会使其失效。日志恢复后的租约默认隔离，只有宿主确认终止后才可安全回收。
- `/pp-handoff` 和 `/pp-resume` 跨会话交接，`session_recall` 按需查看；检查点仅提取限量、脱敏的事实与显式决策，不写入静态提示词，也不保存完整对话。
- SideChat 依赖 DSH 0.2.1-rc.5 的原生身份验证；在 0.2.0-rc.2 上默认关闭（fail-closed）。本机 `127.0.0.1` 单人评估可在「设置 → DSH Powerpack」勾选「允许旧版宿主本机 SideChat」（`features.allowLegacyLocalSideChat: true`）开启；该开关绝不会覆盖真实的非 owner 身份，且非回环监听会自动拒绝，切勿在共享或非回环部署中开启。它是独立只读伴生会话，可跟随主会话模型或从宿主目录独立选择模型。切换后清空旧对话并保留输入草稿，支持提炼纠偏指令和复制确认，按 Escape 关闭并释放会话。回复由用户手动粘贴，伴生会话空闲 15 分钟后回收。
- 切模型时默认保留最近 2 张图。遇到图片请求体过大（413）会用宿主原生投影继续卸载旧图并重试，原图保留在磁盘。保留数设为 0 时仅在遇到 413 后恢复。
- 设置页支持预算、比例、并发上限、护栏档位与功能开关。已挂载工具在请求边界动态裁剪；未挂载模块的重新开启需新会话或宿主原生装配。

本版本仍为开发预览。云端的宿主和浏览器检查使用临时 profile 及脚本化模型。Windows 桌面权限、支持原生 Shell 沙箱的环境和真实模型缓存指标仍需实机验证。
