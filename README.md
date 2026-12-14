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

Use `pnpm` and a Node.js version supported by your DSH installation. This preview targets **DSH 0.3.0-rc.2** (Node.js `^24.22.3 || >=26.13.1`) and keeps support for **0.2.2-rc.5**, **0.2.1-rc.5** and **0.2.0-rc.2** (SideChat off by default; loopback-only opt-in). For 0.3 and 0.2.2, set `DSH_HOME` to a fresh directory before trying these commands. This does not migrate existing profiles. From the repository root:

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
npm run package:check
```

`npm run presets:write` regenerates the YAML from `scripts/sync-presets.mjs`; do not edit the generated YAML individually. Edit the frontend in `client/` and run `npm run client:write` to generate the classic script loaded by `window.__ModuleLoader__`. `npm run avatars:write` updates artwork from `assets/assistant-avatar` and regenerates the frontend; no external asset request is needed. The sidebar icon uses the DSH whale primitive when available.

The host harness covers the shipped presets and SideChat with an offline model fixture (including failure/retry on rc.5). For Chromium UI and upgrade/rollback checks, run:

```sh
# Current stage-one contract, against an unpacked npm artifact:
POWERPACK_BROWSER_BUNDLE=/path/to/unpacked-package node test/integration/stage1-browser.mjs /path/to/dsh /path/to/playwright-core-prefix /path/to/chromium
# Broader historical UI suite (contains older UI assumptions):
node test/integration/client-browser.mjs /path/to/dsh /path/to/playwright-core-prefix /path/to/chromium
node test/integration/web-upgrade.mjs /path/to/dsh /path/to/unpacked-baseline /path/to/unpacked-candidate /path/to/chromium
```

The upgrade harness needs SearXNG 0.5.1, Playwright fetch 0.2.23 and billion-context 0.1.218 in the standalone DSH installation's `node_modules`. It starts a disposable profile, uses local deterministic search/HTML/manifest responses, and exercises the actual search and fetch tools. No upstream search service, model billing, or live compression is involved.

## Context and continuity

The default 200,000-token budget warns at 75% and checkpoints at 82%. The plugin prefers `billion-context`, retaining `acp_status`, `compress`, `decompress`, and `search_context` when the host exposes them. Missing tools are surfaced in the dashboard. Native compression is disabled unless explicitly enabled as a fallback when billion-context is absent. Loader changes are probed at status/composition boundaries; a previously mounted native compressor may require recompose or a new session. These settings are not a hard model context limit, and no compression savings are promised without measuring the actual host.

`/pp-status` reports context and verification, `/pp-swarm` displays the task board, and `/pp-audit` lists recent guard events. `/pp-handoff` saves a project checkpoint and `/pp-resume` lists or injects a selected handoff. The reporting commands and the checkpoint list use Markdown by default. Add `--json` for the original structured output. `session_recall` provides a scoped read-only list/get/search operation in configured presets. Project checkpoints live outside the workspace under `$DSH_HOME/powerpack/checkpoints` by default, retain up to 20 sessions per project, and contain bounded redacted evidence, not raw transcripts. `/pp-handoff --memory` additionally attempts a native version-checked update to an ignored, untracked `MEMORY.local.md` when the workspace has write permission. Unknown credentials may evade pattern redaction; never put secrets into shared artifacts or handoff notes.

## Swarms and verification

1. `swarm_board.plan` records a DAG with role, dependencies, and nonoverlapping write scopes.
2. Spawn an eligible task with `[pp-task:<id>]` in the description or the prompt's first nonblank line. A unique task can be matched without a tag. Use `swarm_board.assign` to reserve a lease explicitly. PTC can plan and assign in one call before returning to native writer tools.
3. Scouts share compact artifacts via `artifact_put` / `artifact_get`. Coders use native tool presentation so the host can check each edit against its lease and can run test or type-check commands through the board’s `verify` action. `subagent_ops.wait` is a bounded barrier; `inspect`, `cancel`, `broadcast` are ownership checked.
4. A swarm verifier depends on the completed coder task. Swarm and `pp-self-audit` verifiers can run `swarm_board.verify` under the host's read-only shell policy. Report `passed` or `changes_requested` separately on the dependency or `parent-verification`. A pass is provisional until the verifier exits successfully, and a later overlapping write invalidates evidence.
5. Use `swarm_board.drop` for unused tasks without edits, leases, or remaining dependents. Strict `finalize` / Goal completion requires completed, verified tasks for the work that remains. In self-audit presets, a native Stop hook steers at most three continuations and leaves an explicit blocked status if verification is missing. It cannot retract already-streamed text or guarantee the host will suppress an unverified final reply.

The writable delegation presets hide parent-only planning, Goal, user-question, recall and delegation tools from child catalogs. Guard denials identify the lease and allowed paths, task IDs awaiting assignment or the dirty files and tasks awaiting verification.

Task, artifact and lease snapshots use a native session-log projection when supported, with an atomic outside-workspace journal fallback. Replayed write leases are quarantined: no recovered lease grants write authority. Do not force-release an orphaned writer without confirmed native termination. A new clean session plus the project handoff is the conservative recovery path if ownership cannot be proved.

Native sandbox policy is the security boundary. Protected-path checks prevent common accidental edits and detect obvious literal protected paths in shell commands. General shell/interpreter programs cannot be proved safe by string inspection; a scoped writer can use `swarm_board({ action: "verify", command: "node --test" })` while its lease is active. The native shell runs that command in read-only mode and fails closed when a sandbox backend is unavailable. For suites that need to create artifacts, the parent can arrange a separate native validation run after writer leases are released. The guard is not a substitute for OS sandbox enforcement.

To override the host-wide native read-before-edit policy, configure the `fs-observation-policy` row in your DSH profile overlay.

## Image payload recovery

On a main-session model switch, Powerpack keeps the two most recent retained images in the request history by default. If a gateway still returns 413, Powerpack uses DSH’s native `image/offload` projection and retries with fewer retained images. Original files stay readable on disk. Recovery stops after five attempts for the same user message. Text-only 413 errors follow the normal host error path.

Configure the feature with `features.imagePayloadRecovery` and set `compaction.keepRecentImagesOnSwitch` to an integer from 0 to 20. A value of 0 enables recovery only after a 413. Image format conversion belongs to the attachment layer. For the LM Studio WebP compatibility issue, see the separate `pureexe/dsh-image-base64` community plugin.

## SideChat and settings

New conversations use **Chat** by default. Choose **Work** before sending a first message to enable a work preset. Use **Continue in Work** in an existing Chat conversation to open a same-workspace session with a redacted handoff draft. The dropdown shows three common presets and seven specialized and swarm modes. Suggested prompts fill the main composer for you to edit and send. In **Settings → DSH Powerpack**, choose a default mode and set the header context meter to **Warn only**, **Always show**, or **Off**. The header shows read-only status, active swarm or verification work, and context usage when the host reports it.

Open **Assistant** (the persistent Dot session) from the sidebar. It opens the same native session under the current `DSH_HOME`. Its pixel avatar reflects idle, thinking, and a completed reply, and uses a static portrait when reduced motion is enabled. Dot uses the current workspace when first opened from a conversation and its private workspace when opened without one. Open **Assistant options → Long-term memory** in the header to view and edit the saved notes. **Session statistics** shows usage when the host reports it. Dot stores redacted notes, capped at 16 KiB, in `$DSH_HOME/powerpack/dot/memory.md` and retains them if its native session is deleted and recreated. Inputs above 65,536 UTF-16 code units are rejected before memory scanning and leave the previous notes unchanged. The shared note/checkpoint/preview sanitizer masks recognized multiline secrets before truncation; oversized preview/checkpoint text is replaced with an omission marker, not a raw prefix. This is best-effort hygiene, not a guarantee to find every secret. Dot requires the same owner authentication or loopback-only compatibility setting as SideChat.

Open SideChat from the circular left arrow on the right edge of an active main conversation, or press **Alt+/**. On layouts without the side mount point, the arrow stays in the conversation header. If the feature is unavailable, the arrow shows why without changing permissions. Choose an active main session and follow its model or choose a separate model from DSH's catalog. Switching models starts a fresh read-only companion and preserves the unsent draft. Use **Stop** to end generation and retain the text received so far. **Insert into composer** appends the latest reply to the main draft for you to send. From pages without a main composer, it copies the reply. Press Enter to send in SideChat, Shift+Enter to add a line, or Escape to dismiss the model menu first, or close the drawer from the input. SideChat runs a separate read-only agent under native `approval: never`. Older hosts without owner principals support SideChat and Dot through **Settings → DSH Powerpack → Allow legacy local SideChat and Dot** (`features.allowLegacyLocalSideChat`). This option requires a single-user loopback listener and preserves real owner checks. Closing disposes the companion. Idle companions expire after 15 minutes. When following the main session, the next question after a main-model change uses a fresh companion. An explicit SideChat model stays on its chosen route.

The Settings section, bundle page, row configuration, and official DSH Powerpack page share one settings form. Each keeps the core controls visible and groups compression, features, guardrails and swarm quotas under Advanced settings. The audit card filters policy, image recovery and native permission events by category. On the Settings, bundle and row surfaces, these diagnostics are collapsed by default. Native restrictions are refreshed at safe request boundaries for already-mounted tools. Enabling a plugin that was omitted at initial composition requires a new session or supported native recompose. Memory/project instructions are composition-time filters; permission switches do not intentionally rewrite static Powerpack contract text.

## 中文说明

本预发布版适配 **DSH 0.3.0-rc.2**（Node.js `^24.22.3 || >=26.13.1`），保留 0.2.2-rc.5、0.2.1-rc.5 和 0.2.0-rc.2 支持。试用 0.3 或 0.2.2 前请先将 `DSH_HOME` 指向新目录，不要直接覆盖日用配置。插件提供 13 档预设、200K 上下文水位、分级护栏、蜂群任务板和只读 SideChat。大多数预设默认使用 PTC。Chat、严格自审核编码、签发写租约的主控及编码子代理使用原生工具呈现。运行时依赖宿主文件系统和沙箱，无第三方依赖。

- 安装前确认 `dsh` 与 `pnpm` 在 PATH 中。进入仓库根目录后执行上方两条命令，在 Web 的插件页确认 Powerpack 已加载，再在新会话选择预设。左下角「设置」里的 DSH Powerpack 与插件页共用同一份配置。
- 新会话默认进入只读 Chat。首条消息前可切到工作模式，展开三档常用和七档专项预设。已有对话可点「去工作模式修改」，在同一工作区打开带脱敏摘要的工作草稿。点击推荐问题也会填入主输入框，编辑后可手动发送。设置页可调整默认模式和顶栏水位显示方式。
- 侧栏「助手」入口打开同一条持续会话。头像会随待机、思考、回复完成变化；开启减少动态效果后使用静态头像。首次从对话内打开时使用当前工作区，从无工作区的侧栏打开时使用私有工作区。可在顶栏「助手选项 → 长期记忆」查看和编辑脱敏后的长期记忆，最多 16 KiB。删除 Dot 会话后，再打开会保留已有记忆。
- 默认优先 `billion-context`：150K 预警、164K 自动检查点，原生兜底需明确开启。工具缺失时面板显示，不能把未知遥测当成真实数值。
- 蜂群先登记 DAG，再签发互斥写范围。派发时通过 `[pp-task:<id>]` 指定任务并领取租约，也可用 `assign` 提前预约。独立核验员可通过 `swarm_board.verify` 在宿主只读沙箱中执行检查，再单独提交报告。核验报告在正常退出后确认，重叠修改会使其失效。日志恢复后的租约默认隔离，只有宿主确认终止后才可安全回收。
- `/pp-handoff` 和 `/pp-resume` 跨会话交接，`session_recall` 按需查看；检查点仅提取限量、脱敏的事实与显式决策，不写入静态提示词，也不保存完整对话。
- SideChat 与助手在 0.2.1-rc.5、0.2.2-rc.5 和 0.3.0-rc.2 上使用原生 owner 鉴权。0.3 的交接预览仅允许同一登录在原标签页内恢复，有效期 15 分钟，恢复不会自动发送。DSH 0.2.0-rc.2 的本机 `127.0.0.1` 单人环境可在「设置 → DSH Powerpack」开启「允许旧版宿主本机伴生聊天与 Dot」。按 Alt+/ 可开关 SideChat。切换模型会保留草稿并提示已开启新会话。停止生成时保留已收到的内容，点「填入主输入框」可追加到主草稿。关闭会释放伴生会话，空闲会话在 15 分钟后回收。
- 切模型时默认保留最近 2 张图。遇到图片请求体过大（413）会用宿主原生投影继续卸载旧图并重试，原图保留在磁盘。保留数设为 0 时仅在遇到 413 后恢复。
- 设置页支持预算、比例、并发上限、护栏档位与功能开关。已挂载工具在请求边界动态裁剪；未挂载模块的重新开启需新会话或宿主原生装配。

本版本仍为开发预览。云端的宿主和浏览器检查使用临时 profile 及脚本化模型。Windows 桌面权限、支持原生 Shell 沙箱的环境和真实模型缓存指标仍需实机验证。


## v1.6 SideChat / Dot (development preview, R6)

Based on `feat/powerpack-v1.5-hci@8646fd7`. SideChat follows the active main-session scope without a global target selector. Closing the wing leaves its native instance alive. Per-session drafts remain in memory. The server serializes admission by owner and main session, charges pending retirement against the native instance limit, and checks native read-only/approval-never policy. Resolve restores an existing instance or reports its expiry/model change; poll does not renew idle lifetime. Ask, stop and reset carry instance/request fences. A failed transport does not replay the user's question. Historical replies and uncertain questions remain reviewable separately from the new instance; explicit model switching starts a fresh history. The wing locates the scoped native conversation container, including its sticky composer seat, and supports push/overlay and a scoped header fallback. Draft insertion is binding-checked; Dot handoff is draft-only. Authorization cache domains incorporate native access mode and a profile fingerprint; no new authentication system is introduced.

Dot retains the native Agent inbox and native request-id submission echo. On verified composer surfaces, send and stop are separate. For ordinary text during an observed open turn, an authenticated RPC checks the exact Agent generation and turn, then uses native `steer` or `followup` without an intervening await; a closed/advanced turn queues once, a replaced instance is rejected, and an admitted request ID is not replayed. Idle, rich and unsupported input paths retain the native composer (rich busy input uses Queue rather than unguarded Steer). Stop and queue promotion check the observed generation and turn; promotion calls native `updateQueue` once. Alt+Up withdraws an eligible single-block text item after checking its identity and text. Uncertain send/withdraw results are kept for explicit manual review, not automatic retransmission. Attachment/reference-bearing queue items are not automatically withdrawn: the native public composer API does not provide a lossless restoration transaction for them. Native pending submission and inbox evidence drive compact receipt status.

Dot separates conversational turn completion from engineering task finalization. The bound parent cannot run foreground subagents, synchronously wait for children, execute workspace writes/shell, or directly run swarm verification. The explicit `swarm_board.finalize` gate remains. The generator distinguishes legacy rc.2 backgroundMode from rc.5 managed async activation and regenerates affected presets; Dot omits the native goal loop. Worker rows use actual child identities and task descriptions, native cancel, and evidence of native message acceptance versus entry into model-visible history (not proof of model reading). Child-to-Dot messages are restricted to concise `[question]`, `[result]`, `[exception]` updates; prompt instructions request short final summaries. No second inbox or new dependency is added.

R6 checks that a SideChat handoff and the existing Dot belong to the same native workspace. A mismatch leaves both drafts untouched. Successful handoffs append to the Dot draft without sending it. Internal companions are hidden from ordinary conversation views; host diagnostics still retain the tagged observation. SideChat is offered only on eligible sessions, and next-turn and next-step receipts are distinct.

**Validation:** `npm test` passes on the source checkout. The packed artifact was exercised on Linux DSH 0.2.0-rc.2 and 0.2.1-rc.5 with a local scripted model. DSH rc.5 Web also verified cross-workspace refusal, same-workspace draft insertion, ordinary list visibility, queue/withdraw, and Stop. No Windows desktop or real provider API was tested. Native rich draft restoration and a strict fence on all native submission entry points are not implemented.

### DSH 0.3.0-rc.2 Web preview

The host supplies DSH and its registries. Do not add another DSH core to the
profile. New Assistant sessions use the host's SessionData; projection handles
serve the audit, swarm and image guards. A same-tab Work preview can be restored
for 15 minutes with the same authenticated browser login. Only references are
saved in tab storage, not the chat excerpt. A different login on the same device
cannot reuse the receipt. Neither handoff nor preview restoration submits a message.

The Windows checks use the standalone Web host, Chromium, a packed plugin and
offline fixtures, not the desktop shell or a paid provider. The upgrade test
keeps a disposable session store but creates a fresh Web profile. It checks
Assistant identity, history, delivery receipt and memory, not migration of user
configuration. Set `POWERPACK_SEED_BUNDLE` to an unpacked older PowerPack build
to seed with that build instead of the candidate.

```sh
node test/integration/dsh-version-upgrade.mjs /path/to/dsh-022-rc5 /path/to/dsh-030-rc2 /path/to/unpacked-package
POWERPACK_TEST_BUNDLE=/path/to/unpacked-package node test/integration/chat-handoff-browser.mjs /path/to/dsh-030-rc2 /path/to/playwright-core-prefix /path/to/chromium complete
POWERPACK_TEST_BUNDLE=/path/to/unpacked-package node test/integration/chat-handoff-browser.mjs /path/to/dsh-030-rc2 /path/to/playwright-core-prefix /path/to/chromium partial
```

### DSH 0.2.2-rc.5 fresh-profile preview

Use a new, disposable `DSH_HOME` to try the preview. DSH 0.2.2-rc.5 rejects
some old Assistant logs that begin with a synthetic turn zero. When the archive
error appears, **Start fresh Assistant (keep memory)** lets you confirm a new
conversation. The replacement keeps the saved long-term memory and leaves the
old log available to the earlier DSH version.

Linux Web fixtures cover cold reopening of a newly created Assistant, SideChat,
and Assistant sends with delayed admission, exact read-only receipt lookup, no
automatic replay, one occurrence per send, and stable visual order through
reload. The preset integration covers permission switching, model-switch image
recovery, delegation and independent verification with scripted providers.
The real Billion-context 0.1.218 engine folded synthetic history; the next
loopback model request received the summary and recent context with the folded
material reduced. Live provider routing, automatic model selection of what to
compress, and Windows desktop are not certified by these tests.

Run the isolated checks with installed npm packages:

```sh
node test/integration/dsh-version-upgrade.mjs /path/to/dsh-rc2 /path/to/dsh-022-rc5 /path/to/bundle
node test/integration/dsh-version-upgrade.mjs /path/to/dsh-022-rc5 /path/to/dsh-022-rc5 /path/to/bundle
node test/integration/billion-engine.mjs /path/to/dsh-022-rc5 /path/to/billion-context/package /path/to/bundle
```

## Design review / 界面评审

PowerPack bundles `dsh-impeccable`, a text-only DSH adaptation of Impeccable Critique and Polish. Ask the agent to load that skill for a read-only interface critique or an authorized refinement. It follows the current project's `DESIGN.md` and the native DSH controls. It does not install the upstream CLI or its hooks.

评审时让助手加载 `dsh-impeccable` 并用 critique；确认要细修后再用 polish。插件只打包说明，不装上游程序，也不会更改界面主题。来源和许可见 [Skill 署名](skills/dsh-impeccable/NOTICE.md)。

## Optional 3D modeling / 可选 3D 建模

让助手加载 `dsh-forma-modeling`，例如「做一块 60 × 30 × 6 mm 的板，两孔直径 5 mm、中心距 36 mm，给我预览和 STL」。适合简单零件和道具；支持可编辑源码、PNG 预览、GLB 或 STL，不是角色动画工具。

PowerPack only bundles the [3D modeling skill](skills/dsh-forma-modeling/SKILL.md), not the Forma engine. Install the [pinned CLI separately](skills/dsh-forma-modeling/references/cli.md) if you want to use it. Installing PowerPack does not install Forma, start an MCP server, or add a new UI control. To verify the example and its 36 mm → 44 mm modification, run `node test/integration/forma-cli.mjs /path/to/forma-3d/bin/forma.mjs`.

## Acknowledgments / 致谢

Thanks to [OpenAI Codex](https://openai.com/codex/), [Anthropic Claude](https://www.anthropic.com/claude), and Gemini via [Google Antigravity](https://antigravity.google/) for assisting with the development of DSH Powerpack.

感谢 OpenAI Codex、Anthropic Claude 和通过 Google Antigravity 使用的 Gemini 协助开发 DSH Powerpack。
