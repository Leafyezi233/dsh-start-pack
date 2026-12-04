window.__ModuleLoader__.load({
	id: '@local/dsh-powerpack',
	factory(require) {
const { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } = require('react');
const { jsx, jsxs } = require('react/jsx-runtime');
const PACKAGE_NAME = '@local/dsh-powerpack';
const NAMESPACE = 'powerpack';
const LOCALE = 'plugins.powerpack';
const translations = {
	defaultMode: ['New session default', '新会话默认模式'],
	headerWatermarkHud: ['Header context meter', '顶栏上下文水位'],
	watermarkWarn: ['Warn only (≥75% by default)', '仅预警（默认 ≥75%）'],
	watermarkAlways: ['Always show', '常驻显示'],
	watermarkOff: ['Off', '隐藏'],
	rememberMode: ['Remember last mode', '记住上次选择'],
	sessionMode: ['New session mode', '新会话模式'],
	chatMode: ['Chat', 'Chat'],
	workMode: ['Work', '工作'],
	workMenu: ['Choose work preset', '选择工作预设'],
	commonWork: ['Common work presets', '常用工作模式'],
	'use.pp-build': ['Everyday fixes and small features', '日常编码与修复'],
	'use.pp-review': ['Review changes or research a question', '审查改动或查证问题'],
	'use.pp-swarm-full': ['Parallel coding with independent review', '并行编码与独立核验'],
	'use.pp-brief': ['A small tool set for focused changes', '少量工具处理局部改动'],
	'use.pp-architect': ['Compare designs and prepare RFCs', '比较架构方案与撰写 RFC'],
	'use.pp-self-audit': ['Code with an independent verification gate', '编码后通过独立核验门禁'],
	'use.pp-swarm-scout': ['Explore several leads in parallel', '并行只读侦察多条线索'],
	'use.pp-swarm-lite': ['Parallel coding across disjoint write scopes', '按互斥写范围并行编码'],
	'use.pp-swarm-auto': ['Unattended goals with swarm verification', '无人值守目标与蜂群核验'],
	'use.pp-batch': ['Unattended work on a clear goal', '目标明确的无人值守批处理'],
	'use.pp-delegate': ['Legacy workflows using two delegation roles', '兼容旧版双轨委派流程'],
	'pp-chat': ['Read-only chat', '轻量只读对话'],
	modeSelectFailed: ['Could not switch mode. Try selecting it again.', '无法切换模式，请重试。'],
	modePromptFailed: ['Main composer unavailable.', '主输入框暂不可用。'],
	chatPromptRead: ['Map the project directories and entry points', '梳理这个项目的核心目录结构与主入口'],
	chatPromptCompare: ['Analyze this error log without changing code:', '只读分析一段报错日志（不改代码）：'],
	chatPromptOptions: ['Discuss trade-offs before changing files:', '先讨论实现方案的利弊权衡，暂不修改文件：'],
	workPromptPlan: [
		'Draft a plan and acceptance criteria before changing code:',
		'先拟定实现计划与验收标准，确认后再动代码：',
	],
	workPromptTest: ['Fix this issue and run the relevant checks:', '定位并修复以下问题，修改后运行相关测试：'],
	workPromptRead: ['Review uncommitted changes and report risks', '只读审查当前未提交改动并汇报风险点'],
	dotTitle: ['Dot Chief Assistant', 'Dot 首席助手'],
	dotReturn: ['Continue planning with Dot', '回到 Dot 首席助手继续规划'],
	dotOpening: ['Opening Dot…', '正在打开 Dot…'],
	dotRetry: ['Retry', '重试'],
	dotUnavailable: [
		'Dot needs an authenticated owner. On a single-user loopback host, enable legacy compatibility in Settings → DSH Powerpack.',
		'Dot 需要 owner 身份。单人回环宿主可在「设置 → DSH Powerpack」开启本机兼容。',
	],
	dotMemory: ['Long-term memory', '长期记忆'],
	dotMemoryEmpty: ['No saved notes yet.', '暂无已保存的记忆。'],
	editMemory: ['Edit', '编辑'],
	saveMemory: ['Save', '保存'],
	cancelMemory: ['Cancel', '取消'],
	clearMemory: ['Clear', '清空'],
	confirmClearMemory: ['Clear saved memory?', '清空已保存的记忆？'],
	clearSavedMemory: ['Clear saved memory', '确认清空记忆'],
	memoryLimit: ['Memory is limited to 16 KiB.', '长期记忆上限为 16 KiB。'],
	memoryDraft: ['Unsaved draft retained', '已保留未保存的草稿'],
	insertSwarm: ['Insert /pp-swarm', '填入 /pp-swarm'],
	insertHandoff: ['Insert /pp-handoff', '填入 /pp-handoff'],
	hudDraftProtected: [
		'Use an empty composer to insert this command, or copy it. Your draft is still in the composer.',
		'请在空白输入框中填入此命令，或复制命令。现有草稿仍在输入框中。',
	],
	hudRunning: ['Running', '运行中'],
	hudPending: ['Awaiting review', '待核验'],
	hudBlocked: ['Verification blocked', '验证阻塞'],
	hudUnverified: ['Verification pending', '验证待完成'],
	billionStatus: ['billion-context', 'billion-context'],
	sideModel: ['SideChat model', '伴生聊天模型'],
	followMain: ['Follow main session', '跟随主会话'],
	diagnostics: ['Web search and diagnostics', '联网搜索与运行诊断'],
	'config.imagePayloadRecovery': ['Image 413 protection and recovery', '切模型图片 413 自动保护与恢复'],
	imageRecoveryHelp: [
		'Retire older images from model requests when switching routes or recovering from a 413. Originals stay on disk.',
		'切换模型或遇到请求体过大（413）时，用宿主的图片卸载功能移除请求中的旧图，原图保留在本地。',
	],
	'config.keepRecentImagesOnSwitch': ['Recent images to keep on model switch', '切模型时默认保留最近图片数'],
	keepImagesHelp: ['Set to 0 to recover only after a 413.', '设为 0 时仅在遇到 413 时恢复。'],
	ringHelp: ['Capacity for recent guard and recovery events.', '近期护栏与恢复事件的缓冲区容量。'],
	sideChatHelp: ['Read-only advisor with an optional independent model.', '只读顾问，可独立选择模型。'],
	image_offload_switch: ['Images trimmed on model switch', '切模型图片卸载'],
	image_offload_recovery: ['Image payload recovery', '图片请求体恢复'],
	imagesOffloaded: ['Offloaded', '已卸载'],
	imagesKept: ['Kept', '保留'],
	sideChatTitle: ['SideChat', '伴生聊天'],
	handoffDot: ['Hand off to Dot', '转交 Dot 规划'],
	handoffWorkspace: ['Dot belongs to another workspace. Nothing was transferred.', '首席助手绑定在另一工作区。内容未转交。'],
	handoffUnavailable: ['The source session changed. Nothing was transferred.', '来源会话已切换或不可用。内容未转交。'],
	sideInternal: ['Open this companion from its source conversation.', '请从来源会话打开伴生聊天。'],
	dotQueued: ['Queued for a later turn', '已排队，本轮结束后处理'],
	dotWorking: ['Working…', '处理中…'],
	dotSending: ['Sending…', '发送中'],
	dotReceived: ['Received; waiting for the next step', '已收下，稍后响应'],
	dotSendRejected: ['Send rejected; restore this draft manually.', '发送未受理，可手动恢复草稿。'],
	dotSendUncertain: ['Delivery unconfirmed. Check the conversation before restoring.', '送达未确认，恢复草稿前请核对会话。'],
	sideChanged: ['Another window changed this side session; reconnected.', '另一窗口已更新侧聊，已重新核对。'],
	sidePrevious: ['Previous side session (not included in the new context)', '以下为旧侧聊记录，不带入新会话上下文'],
	sideRecovery: ['Previous question (review before restoring)', '待核对的上一条提问'],
	workerReceipts: ['Accepted / admitted to context / pending', '已投递 / 已入上下文 / 待处理'],
	workerExecuting: ['Executing', '执行中'],
	workerCancelling: ['Cancellation requested', '中止请求已发出'],
	workerAbort: ['Abort workers', '中止'],
	dotPromote: ['Steer latest queued message', '提前插话'],
	dotWithdraw: ['Edit latest queued message', '撤回编辑'],
	dotQueueChanged: ['Queue changed; check the native queue before retrying.', '队列已变化或暂时无法确认，请先核对队列。'],
	dotTurnChanged: ['The turn changed or could not be confirmed.', '当前回合已变化或暂时无法确认。'],
	dotRecoveryReady: ['Withdrawn message: restore to draft when ready.', '已撤回，点击填入草稿继续编辑。'],
	dotRecoveryUncertain: ['Withdrawal unconfirmed. Check the queue and transcript before restoring.', '撤回结果未确认，请核对队列和聊天记录后再恢复。'],
	sideEdgeHint: ['SideChat · Alt+/', '伴生聊天 · Alt+/'],
	handoffPrefix: ['[Read-only diagnosis from main session ', '[来自主会话 '],
	handoffSuffix: [']', ' 的只读诊断]'],
	handoffSource: ['Source session: ', '来源会话: '],
	handoffBody: ['Diagnosis excerpts:', '诊断摘录：'],
	handoffQuestion: ['Question: ', '原问题：'],
	handoffEvidence: ['Tools observed: ', '侧聊使用的工具：'],
	handoffNext: ['Next: Review these notes and propose a plan; do not start changes yet.', '下一步：核对摘录并给出方案，先不开始改动。'],
	sideExpired: ['Previous side session expired. The next question starts a new one.', '原侧聊已过期，下一问将开启新侧聊。'],
	sideReset: ['Stopped. The next question starts a new side session.', '已停止。下一问将开启新侧聊，不带入上方记录。'],
	sideUncertain: ['Delivery unconfirmed. Review the conversation before sending again.', '发送未确认，请核对会话后再决定是否重发。'],
	workerRunning: ['Working in background', '正在后台处理'],
	workerView: ['View', '查看'],
	workerCancelRequested: ['Cancellation requested; completed changes remain.', '已请求中止，已完成的改动仍保留。'],
	workerCancelPartial: ['Some cancellations are unsupported or unconfirmed.', '部分中止请求不受支持或尚未确认。'],
	insertComposer: ['Insert into composer', '填入主输入框'],
	stop: ['Stop', '停止'],
	stopped: ['(Stopped)', '（已停止）'],
	modelSwitched: [
		'Switched to {model}. New read-only session. Draft kept.',
		'已切换至 {model}。新的只读伴生会话已开启，草稿已保留。',
	],
	readonlyBadge: ['Read-only', '只读'],
	close: ['Close', '关闭'],
	mainSession: ['Main session', '主会话'],
	gaugeWarning: ['warning', '预警'],
	gaugeCheckpoint: ['automatic checkpoint', '自动保存检查点'],
	sideTools: ['Read-only tools', '只读工具'],
	sideNewline: ['Shift+Enter for a new line', 'Shift+Enter 换行'],
	contextUnknown: ['Native context telemetry unavailable', '原生上下文遥测不可用'],
	contextBudget: ['Context budget', '上下文水位'],
	compressHint: [
		'Checkpoint threshold reached. Use billion-context compress.',
		'已达检查点阈值。请用 billion-context compress。',
	],
	contextWarn: ['Context approaching 200K.', '上下文接近 200K。'],
	swarmBoard: ['Swarm board', '蜂群任务板'],
	emptySwarm: ['No swarm tasks', '暂无蜂群任务'],
	verified: ['Verified', '已验证'],
	chipSteer: ['Draft steer prompt', '提炼纠偏指令'],
	chipSteerPrompt: [
		'Based on the latest main-session snapshot, draft a concise 2-4 line steering instruction ready to paste into the main session (target files, fix direction, and verification criteria; no filler).',
		'基于主会话最新快照，提炼 2-4 行可直接粘贴给主会话的精简纠偏指令（写明目标文件、修正方向与验收条件，不要多余解释）。',
	],
	copiedInstruction: ['✓ Copied', '✓ 已复制'],
	sideEmptyHint: [
		'I observe the main session read-only. Its work and cache stay intact. Choose a shortcut or ask a question.',
		'我以只读方式观察当前主会话，任务和缓存保持原样。点下方卡片或直接提问。',
	],
	settings: ['Settings', '设置'],
	saving: ['Saving…', '保存中…'],
	saved: ['✓ Saved', '✓ 已保存'],
	invalidNumber: ['Enter a number within the field range.', '请输入范围内的有效数值。'],
	invalidRatios: [
		'The warning ratio must be at or below the trigger ratio.',
		'预警比例必须小于或等于触发比例。',
	],
	morePresets: ['Specialized and advanced presets (8)', '更多专项与进阶预设（8 档）'],
	security: ['Security and audit', '安全与审计'],
	chipProgress: ['Current progress', '当前进度'],
	chipSwarm: ['Swarm status', '蜂群状态'],
	webSearchTitle: ['Web search', '联网搜索'],
	searchUnverified: ['Provider detected; connectivity not checked', '已检测到搜索源，未测试连通性'],
	searchStock: [
		'Default DeepSeek provider; connectivity not checked',
		'使用 DeepSeek 默认搜索源，未测试连通性',
	],
	searchNone: ['No enabled search provider detected', '未检测到启用的搜索源'],
	searchNotRegistered: ['Plugin enabled, but the provider did not register', '插件已启用，但搜索源未注册'],
	searchEndpoint: ['SearXNG needs a valid endpoint', 'SearXNG 需要有效的实例地址'],
	searchEndpointHint: [
		'Set the SearXNG base URL in its settings or via SEARXNG_URL.',
		'请在 SearXNG 插件中设置实例地址，或设置 SEARXNG_URL。',
	],
	searchSelection: ['Provider indicated by profile:', '配置指向的搜索源：'],
	searchInventory: ['Enabled search plugins:', '已启用的搜索插件：'],
	searchInactive: ['Disabled search plugins:', '已禁用的搜索插件：'],
	searchDisabled: ['Disabled', '已关闭'],
	searchUnknown: ['Search status unknown', '搜索状态未知'],
	searchMismatch: ['Configured provider not detected', '未检测到指定的搜索源'],
	searchAmbiguous: ['Multiple possible search providers', '检测到多个候选搜索源'],
	searchResolve: [
		'Set web.searchProvider in the Web profile or disable unwanted providers.',
		'请在 Web 配置中指定 web.searchProvider，或禁用不需要的搜索源。',
	],
	searchManage: ['Manage the provider in its own plugin settings.', '请在对应插件页修改搜索源设置。'],
	searchCopy: ['Copy command', '复制命令'],
	searchCopied: ['Copied', '已复制'],
	searchCopyFailed: [
		'Clipboard unavailable; select and copy the command.',
		'剪贴板不可用，请选中命令手动复制。',
	],
	searchWarn: ['Check search configuration', '请检查搜索配置'],
	reviewNote: ['Review', '评审意见'],
	chipError: ['Analyze recent errors', '最近报错分析'],
	chipRisk: ['Assess change risks', '改动风险评估'],
	refresh: ['Refresh', '刷新'],
	sideUnavailable: ['SideChat unavailable or not authorized.', '伴生聊天不可用或未获授权。'],
	noMainSession: ['No active main session.', '没有活跃的主会话。'],
	copyInstruction: ['Copy', '复制'],
	copyFailed: ['Clipboard unavailable', '剪贴板不可用'],
	sidePlaceholder: ['Ask about the main session', '询问主会话现状'],
	answering: ['Answering…', '回答中…'],
	sideSending: ['Sending…', '发送中…'],
	send: ['Send', '发送'],
	protected_path: ['Protected path', '敏感路径'],
	destructive_cmd: ['Destructive command', '高危命令'],
	scope_conflict: ['Scope conflict', '写范围冲突'],
	audit_gate: ['Verification gate', '自审核门禁'],
	prompt_drift: ['Prompt drift', '提示词漂移'],
	filterAll: ['All audit categories', '全部审计类型'],
	'config.compaction': ['Context compression', '上下文压缩'],
	'config.features': ['Features', '功能开关'],
	'config.guardrails': ['Guardrails', '护栏'],
	'config.swarm': ['Swarm quotas', '蜂群配额'],
	'config.fallbackToNative': ['Allow native fallback', '允许原生兜底'],
	'config.autoCheckpointOnCompact': ['Checkpoint at trigger', '水位触发检查点'],
	'config.memory': ['Project memory', '项目记忆'],
	'config.projectInstructions': ['Project instructions', '项目指令'],
	'config.crossSession': ['Cross-session recall', '跨会话续接'],
	'config.sideChat': ['SideChat', '伴生聊天'],
	'config.allowLegacyLocalSideChat': [
		'Allow legacy local SideChat and Dot (127.0.0.1 single-user only)',
		'允许旧版宿主本机伴生聊天与 Dot（仅限 127.0.0.1 单人环境）',
	],
	sideChatLegacyHelp: [
		'Enables SideChat and Dot on a local DSH 0.2.0-rc.2 without native owner authentication. Requires a loopback listener.',
		'适用于无原生 owner 鉴权的本机 DSH 0.2.0-rc.2，要求 Web 服务监听回环地址。',
	],
	sideChatLegacyBanner: [
		'This DSH build requires the legacy option above for local single-user access to SideChat and Dot.',
		'当前 DSH 版本在本机单人使用时，需要开启上方兼容项才能访问伴生聊天与 Dot。',
	],
	sideChatNonLoopback: [
		'Legacy access to SideChat and Dot requires a loopback web listener.',
		'伴生聊天与 Dot 的旧版兼容模式要求 Web 服务监听回环地址。',
	],
	sideChatNativeOwned: [
		'Native owner auth is active on this host; the legacy option is unnecessary.',
		'当前宿主已启用原生 owner 鉴权，无需开启此兼容项。',
	],
	legacyCompatBadge: ['Local compat', '本机兼容'],
	'config.webTools': ['Web tools', '联网工具'],
	'config.planning': ['Plan mode', '计划模式'],
	'config.todo': ['Todo tools', '待办工具'],
	'config.slashCommands': ['Slash commands', '斜杠命令'],
	'config.promptDriftMonitor': ['Prompt hash monitoring', '提示词哈希监测'],
	'config.protectSensitivePaths': ['Protect sensitive paths', '敏感路径保护'],
	'config.blockDestructiveShell': ['Block destructive shell in batch', '批处理高危命令拦截'],
	'config.enabled': ['Enable swarms', '启用蜂群'],
	'config.enforceWriteScopes': ['Require scoped writes', '要求写范围租约'],
	'config.contextBudgetTokens': ['Token budget', 'Token 预算'],
	'config.warnRatio': ['Warning ratio', '预警比例'],
	'config.triggerRatio': ['Trigger ratio', '触发比例'],
	'config.maxScoutConcurrency': ['Scout concurrency ceiling', '侦察并发上限'],
	'config.maxCoderConcurrency': ['Coder concurrency ceiling', '编码并发上限'],
	'config.maxVerifierConcurrency': ['Verifier concurrency ceiling', '核验并发上限'],
	'config.maxDelegationDepth': ['Delegation depth', '委派深度'],
	'config.selfAuditMode': ['Self-audit mode', '自审核档位'],
	'config.off': ['Off', '关闭'],
	'config.warn': ['Warn', '提醒'],
	'config.strict': ['Strict', '严格'],
	'config.checkpointDirectory': ['Checkpoint directory (blank = default)', '检查点目录（空值为默认）'],
	'config.hotHelp': [
		'Tool changes apply at request boundaries. Newly enabled plugins need a new session or recompose.',
		'工具开关在请求边界生效。新启用的插件需要新会话或重新装配。',
	],
	swarm_persistence: ['Swarm persistence', '蜂群持久化'],
	missingBili: ['Unavailable billion-context tools', '缺失的 billion-context 工具'],
	subagents: ['Active subagents', '活跃子代理'],
	blockedAudit: ['Verification blocked', '验证阻塞'],
	journalMode: ['Board persistence', '任务板持久化'],
	title: ['DSH Powerpack', 'DSH Powerpack'],
	loading: ['Connecting to Powerpack…', '正在连接 Powerpack…'],
	offline: ['Powerpack status unavailable.', '暂时无法获取 Powerpack 状态。'],
	active: ['billion-context compression', 'billion-context 压缩'],
	native: ['Native compression', '原生压缩'],
	'billion-required': [
		'Install or activate billion-context; native fallback is off',
		'请安装或启用 billion-context；原生兜底已关闭',
	],
	advanced: ['Advanced settings and quotas', '高级设置与配额'],
	pending: ['Waiting for compression arbitration', '正在等待压缩仲裁'],
	unknown: ['Compression status unknown', '压缩状态未知'],
	skills: ['Bundled skills', '内嵌技能'],
	pinned: ['Legacy explore pin enabled', '旧版探索只读限制已开启'],
	unpinned: ['Legacy explore pin disabled', '旧版探索只读限制已关闭'],
	pin: ['Pin legacy explore to read-only', '为旧版探索子代理启用只读限制'],
	pinHelp: [
		'Subagents using pp-review always run in a read-only sandbox.',
		'使用 pp-review 的子代理始终在只读沙箱中运行。',
	],
	ring: ['Retained audit events', '保留的审计事件数'],
	settingsUnavailable: ['Powerpack settings are unavailable.', '当前无法读取 Powerpack 设置。'],
	readOnly: ['Settings are read-only in this deployment.', '当前部署的设置为只读。'],
	saveFailed: ['Setting save failed. Try again.', '设置保存失败，请重试。'],
	permission: ['Recommended permissions', '权限搭配建议'],
	'pp-build': ['Day-to-day coding', '日常编码'],
	'pp-review': ['Read-only review and research', '只读审查与调研'],
	'pp-batch': ['Unattended work', '无人值守任务'],
	'pp-delegate': ['Explore and delegate', '并行探索与委派'],
	'pp-brief': ['Minimal tools and stable context', '精简工具与稳定上下文'],
	'pp-architect': ['Read-only architecture', '只读架构'],
	'pp-self-audit': ['Verified coding', '自审核编码'],
	'pp-swarm-scout': ['Scout swarm', '侦察蜂群'],
	'pp-swarm-lite': ['Light swarm', '轻量蜂群'],
	'pp-swarm-full': ['Engineering swarm', '工程蜂群'],
	'pp-swarm-auto': ['Unattended swarm', '无人值守蜂群'],
	audit: ['Permission and sandbox audit', '权限与沙箱审计'],
	policyAudit: ['Powerpack policy audit', 'Powerpack 策略审计'],
	denied: ['Denied', '已拒绝'],
	unavailable: ['Approval unavailable', '审批不可用'],
	cancelled: ['Cancelled', '已取消'],
	sandbox_corrupted: ['Sandbox runner failure', '沙箱运行器故障'],
	fs_guard: ['File observation guard', '文件观察门禁'],
	diagnose: [
		'Use the diagnose-windows-sandbox-acl skill to check the Windows runner.',
		'用 diagnose-windows-sandbox-acl 技能检查 Windows 沙箱。',
	],
	empty: ['No audit events recorded.', '暂无审计事件。'],
};
const primaryPresets = [
	['pp-build', 'workspace-write'],
	['pp-review', 'read-only / readonly-batch'],
	['pp-swarm-full', 'workspace-write'],
];
const specializedPresets = [
	['pp-brief', 'workspace-write'],
	['pp-architect', 'read-only'],
	['pp-self-audit', 'workspace-write'],
	['pp-batch', 'workspace-batch'],
	['pp-swarm-scout', 'readonly-batch'],
	['pp-swarm-lite', 'workspace-write'],
	['pp-swarm-auto', 'workspace-batch'],
	['pp-delegate', 'workspace-write'],
];
const loading = { phase: 'loading' };
const canvas = 'var(--dsw-alias-bg-base, var(--dsw-alias-bg-layer-1, Canvas))';
const layer = 'var(--dsw-alias-bg-module-platform, rgba(127,127,127,.08))';
const border = '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,.22))';
const primary = 'var(--dsw-alias-button-info-fill, #4d6bfe)';
const mono = 'var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)';
const markdownSurface = 'var(--dsw-alias-markdown-code-block, ' + layer + ')';
const muted = { color: 'var(--dsw-alias-label-secondary)' };
const svgPaths = {
	chat: 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H9l-5 2v-5a7.5 7.5 0 1 1 16-4.5Z',
	work: 'M4 5h16v14H4z M8 9l3 3-3 3 M14 15h3',
	down: 'm6 9 6 6 6-6',
	right: 'M4 12h15m-6-6 6 6-6 6',
	chevronLeft: 'm15 6-6 6 6 6',
	chevronRight: 'm9 6 6 6-6 6',
	spark: 'M12 2c.8 6.2 3.8 9.2 10 10-6.2.8-9.2 3.8-10 10-.8-6.2-3.8-9.2-10-10 6.2-.8 9.2-3.8 10-10Z',
	lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
	pulse: 'M2 12h5l3-6 4 12 3-6h5',
	gauge: 'M4 18a9 9 0 1 1 16 0H4Z M12 14l4-4',
	panel: 'M3 5h18v14H3z M15 5v14',
	close: 'm6 6 12 12M18 6 6 18',
	up: 'M12 20V4m-6 6 6-6 6 6',
	stop: 'M7 7h10v10H7z',
};
function icon(name, doc) {
	const attrs = {
		viewBox: '0 0 24 24',
		fill: 'none',
		stroke: 'currentColor',
		class: 'pp-icon-svg',
		'stroke-width': '1.75',
		'stroke-linecap': 'round',
		'stroke-linejoin': 'round',
		'aria-hidden': 'true',
	};
	if (!doc)
		return jsx('svg', {
			viewBox: attrs.viewBox,
			fill: attrs.fill,
			stroke: attrs.stroke,
			className: attrs.class,
			strokeWidth: 1.75,
			strokeLinecap: 'round',
			strokeLinejoin: 'round',
			'aria-hidden': true,
			children: jsx('path', { d: svgPaths[name] }),
		});
	const ns = 'http://www.w3.org/2000/svg';
	const svg = doc.createElementNS(ns, 'svg');
	for (const [key, value] of Object.entries(attrs)) svg.setAttribute(key, value);
	const path = doc.createElementNS(ns, 'path');
	path.setAttribute('d', svgPaths[name]);
	svg.append(path);
	return svg;
}

function activeMainId(ctx) {
	const rows = Object.values(ctx.get('sessions')?.list?.getSnapshot()?.byId ?? {}).filter(row => row.retainedBy?.mainView);
	return rows.length === 1 ? rows[0].id : null;
}
function fillMainComposer(ctx, text, { append = false, requireEmpty = false, expectedSessionId } = {}) {
	const id = activeMainId(ctx);
	if (!id || (expectedSessionId && id !== expectedSessionId)) return false;
	const binding = ctx.get('sessions')?.binding(id);
	const editor = binding && ctx.get('conversation')?.input?.for(binding.ctx);
	const state = editor?.state.getSnapshot();
	if (!state || state.phase !== 'plain' || activeMainId(ctx) !== id) return false;
	const { draft, draftRev, occurrences = [], attachmentIds = [] } = state;
	if (requireEmpty && (draft.trim() || attachmentIds.length || occurrences.length)) return false;
	if (append) {
		const end = occurrences.reduce((n, item) => n - item.length + 1, draft.length);
		if (!editor.actions?.insertText?.((draft && !draft.endsWith('\n') ? '\n' : '') + text, { start: end, end, draftRev })) return false;
	} else if (typeof editor.setDraft === 'function' && !occurrences.length && !attachmentIds.length) editor.setDraft(text);
	else return false;
	editor.focus(); return true;
}

function statusStore(ctx) {
	const listeners = new Set();
	const watchers = new Set();
	const hudSessions = new Map();
	let current = loading;
	let controller;
	let timer;
	let request;
	let refreshAgain = false;

	async function refresh(signal) {
		try {
			const rpc = ctx.get('connection')?.rpc;
			const sessionId = [...hudSessions.values()].at(-1);
			const args = sessionId ? { request: { sessionId } } : {};
			const result = await rpc?.call('/api', NAMESPACE + '/status', { args }, signal);
			if (signal.aborted) return;
			current = result?.ok && result.value ? { phase: 'ready', value: result.value } : { phase: 'offline' };
		} catch {
			if (signal.aborted) return;
			current = { phase: 'offline' };
		}
		for (const listener of [...listeners, ...watchers]) listener();
	}
	function poll(fresh = false) {
		clearTimeout(timer);
		if (request) {
			refreshAgain ||= fresh;
			return request;
		}
		const { signal } = (controller ??= new AbortController());
		request = refresh(signal).finally(() => {
			if (signal.aborted) return;
			request = undefined;
			if (refreshAgain) {
				refreshAgain = false;
				void poll();
			} else if (listeners.size) timer = setTimeout(poll, 3000);
		});
		return request;
	}
	function subscribe(group, listener, sessionId) {
		if (sessionId) hudSessions.set(listener, sessionId);
		group.add(listener);
		if (sessionId || (group.size === 1 && (group === listeners || current.phase === 'loading')))
			void poll(Boolean(sessionId));
		return () => {
			hudSessions.delete(listener);
			group.delete(listener);
			if (!listeners.size) clearTimeout(timer);
			if (listeners.size || watchers.size) return;
			controller?.abort();
			controller = request = undefined;
			refreshAgain = false;
			current = loading;
		};
	}
	return {
		getSnapshot: () => current,
		subscribe: (listener) => subscribe(listeners, listener),
		subscribeHud: (sessionId, listener) => subscribe(listeners, listener, sessionId),
		// Idle launchers need an authorization snapshot without scheduling polls.
		watch: (listener) => subscribe(watchers, listener),
		nudge: () => {
			if (listeners.size || watchers.size) void poll(true);
		},
	};
}

function Health({ snapshot, t }) {
	if (snapshot.phase !== 'ready') return jsx('span', { style: muted, children: t(snapshot.phase) });
	const { compaction, skillCount, pinExploreSubagentReadonly, search } = snapshot.value;
	const modes = {
		active: 'active',
		native: 'native',
		pending: 'pending',
		'billion-required': 'billion-required',
	};
	return jsx('span', {
		children: [
			t(Object.hasOwn(modes, compaction) ? compaction : 'unknown'),
			Number.isInteger(skillCount) && t('skills') + ' ' + skillCount,
			typeof pinExploreSubagentReadonly === 'boolean' && t(pinExploreSubagentReadonly ? 'pinned' : 'unpinned'),
			[
				'ambiguous-risk',
				'configuration-mismatch',
				'endpoint-required',
				'no-provider',
				'provider-not-registered',
			].includes(search?.state) && t('searchWarn'),
		]
			.filter(Boolean)
			.join(' · '),
	});
}

const searchOptions = ['dsh-web-search-aggregation', 'dsh-web-search-searxng'];
function SearchCard({ search, t }) {
	const [feedback, setFeedback] = useState('');
	useEffect(() => {
		if (!feedback || feedback === 'failed') return;
		const timer = setTimeout(() => setFeedback(''), 2000);
		return () => clearTimeout(timer);
	}, [feedback]);
	if (!search) return null;
	const labels = {
		'configured-unverified': 'searchUnverified',
		'stock-selected': 'searchStock',
		disabled: 'searchDisabled',
		unknown: 'searchUnknown',
		'configuration-mismatch': 'searchMismatch',
		'ambiguous-risk': 'searchAmbiguous',
		'endpoint-required': 'searchEndpoint',
		'no-provider': 'searchNone',
		'provider-not-registered': 'searchNotRegistered',
	};
	const warning = [
		'ambiguous-risk',
		'configuration-mismatch',
		'endpoint-required',
		'no-provider',
		'provider-not-registered',
	].includes(search.state);
	const selection = search.selectedProvider ?? search.configuredProvider;
	const enabledPlugins = search.enabledProviders ?? [];
	const disabledPlugins = (search.installedProviders ?? []).filter((name) => !enabledPlugins.includes(name));
	async function copy(name, command) {
		try {
			await navigator.clipboard.writeText(command);
			setFeedback(name);
		} catch {
			setFeedback('failed');
		}
	}
	return jsxs('section', {
		style: { ...cardStyle, ...ui.stack },
		children: [
			jsxs('div', {
				style: ui.row,
				children: [
					jsx('h4', { style: ui.title, children: t('webSearchTitle') }),
					jsx('span', {
						style: { ...ui.badge, ...(warning ? ui.warn : muted) },
						children: t(labels[search.state] ?? 'searchUnknown'),
					}),
				],
			}),
			['ambiguous-risk', 'configuration-mismatch'].includes(search.state) &&
				jsx('p', { role: 'alert', style: ui.warn, children: t('searchResolve') }),
			search.state === 'endpoint-required' &&
				jsx('p', { role: 'alert', style: ui.warn, children: t('searchEndpointHint') }),
			selection && jsx('small', { style: muted, children: t('searchSelection') + ' ' + selection }),
			enabledPlugins.length > 0 &&
				jsx('small', { style: muted, children: t('searchInventory') + ' ' + enabledPlugins.join(', ') }),
			disabledPlugins.length > 0 &&
				jsx('small', { style: muted, children: t('searchInactive') + ' ' + disabledPlugins.join(', ') }),
			search.state === 'configured-unverified' && jsx('small', { style: muted, children: t('searchManage') }),
			['stock-selected', 'no-provider'].includes(search.state) &&
				searchOptions
					.filter((name) => !search.installedProviders?.includes(name))
					.map((name) => {
						const command = 'dsh plugin --profile web add ' + name;
						return jsxs(
							'div',
							{
								style: ui.row,
								children: [
									jsx('code', { style: { overflowWrap: 'anywhere' }, children: command }),
									jsx('button', {
										type: 'button',
										style: ui.btn,
										onClick: () => void copy(name, command),
										children: t(feedback === name ? 'searchCopied' : 'searchCopy'),
									}),
								],
							},
							name,
						);
					}),
			feedback === 'failed' &&
				jsx('small', { role: 'alert', style: ui.error, children: t('searchCopyFailed') }),
		],
	});
}
function Settings({ form, t, launcher, sideChatAuth, onMutate }) {
	const [feedback, setFeedback] = useState('');
	const helpId = useId();
	const saving = useRef(false);
	useEffect(() => {
		if (feedback !== 'saved') return;
		const timer = setTimeout(() => setFeedback(''), 2000);
		return () => clearTimeout(timer);
	}, [feedback]);
	const state = form?.state;
	const config = state?.value ?? {};
	const writable = state?.status === 'ready' && state.writable && typeof form?.mutate === 'function';
	const disabled = !writable || feedback === 'saving';
	const groups = {
		compaction: { fallbackToNative: false, autoCheckpointOnCompact: true },
		features: {
			memory: true,
			projectInstructions: true,
			crossSession: true,
			webTools: true,
			planning: true,
			todo: true,
			slashCommands: true,
			promptDriftMonitor: true,
		},
		guardrails: { protectSensitivePaths: true, blockDestructiveShell: true },
		swarm: { enabled: true, enforceWriteScopes: true },
	};
	const numericFields = {
		compaction: [
			['contextBudgetTokens', 200000, 1000, 2000000, 1000],
			['warnRatio', 0.75, 0.01, 0.99, 0.01],
			['triggerRatio', 0.82, 0.01, 1, 0.01],
		],
		swarm: [
			['maxScoutConcurrency', 6, 1, 32, 1],
			['maxCoderConcurrency', 3, 0, 16, 1],
			['maxVerifierConcurrency', 2, 0, 16, 1],
			['maxDelegationDepth', 2, 0, 8, 1],
		],
	};
	async function save(path, value) {
		if (!writable || saving.current) return false;
		saving.current = true;
		setFeedback('saving');
		let accepted = false;
		try {
			accepted = await form.mutate([{ op: 'set', path, value }]);
		} catch {
			// The form keeps its last accepted value.
		} finally {
			saving.current = false;
		}
		if (accepted && ['features', 'defaultNewSessionMode', 'headerWatermarkHud'].includes(path[0])) onMutate?.();
		setFeedback(accepted ? 'saved' : 'saveFailed');
		return accepted;
	}
	function row(label, control, { help, tone = muted } = {}) {
		return jsxs(
			'label',
			{
				className: 'pp-setting-row',
				children: [
					jsxs('span', {
						children: [t(label), help && jsx('small', { id: helpId + label, style: tone, children: t(help) })],
					}),
					control,
				],
			},
			label,
		);
	}
	function checkbox(path, value, label, options = {}) {
		return row(
			label,
			jsx('input', {
				type: 'checkbox',
				className: 'pp-switch',
				checked: value,
				disabled: disabled || options.inactive,
				'aria-label': t(label),
				'aria-describedby': options.help ? helpId + label : undefined,
				onChange: ({ currentTarget }) => save(path, currentTarget.checked),
			}),
			options,
		);
	}
	function numberField(path, value, label, min, max, step, help) {
		const key = path.at(-1);
		return row(
			label,
			jsx(
				'input',
				{
					type: 'number',
					className: 'pp-number',
					min,
					max,
					step,
					defaultValue: value,
					disabled,
					style: ui.input,
					'aria-label': t(label),
					'aria-describedby': help ? helpId + label : undefined,
					onKeyDown: ({ key, currentTarget }) => {
						if (key === 'Enter') currentTarget.blur();
					},
					async onBlur({ currentTarget: input }) {
						const next = input.valueAsNumber;
						const inverted =
							key === 'warnRatio'
								? next > (config.compaction?.triggerRatio ?? 0.82)
								: key === 'triggerRatio' && next < (config.compaction?.warnRatio ?? 0.75);
						if (!input.validity.valid || !Number.isFinite(next) || inverted) {
							input.value = String(value);
							setFeedback(inverted ? 'invalidRatios' : 'invalidNumber');
						} else if (next !== value && !(await save(path, next))) input.value = String(value);
					},
				},
				value,
			),
			{ help },
		);
	}
	const mode = sideChatAuth?.mode;
	const sideEnabled = config.features?.sideChat ?? true;
	return jsxs('section', {
		className: 'pp-settings',
		children: [
			jsxs('div', {
				style: ui.row,
				children: [
					jsx('h4', { style: { ...ui.title, marginRight: 'auto' }, children: t('settings') }),
					feedback &&
						jsx('small', {
							role: ['saving', 'saved'].includes(feedback) ? 'status' : 'alert',
							style: { ...ui.badge, ...({ saving: muted, saved: ui.success }[feedback] ?? ui.error) },
							children: t(feedback),
						}),
					launcher,
				],
			}),
			state?.status !== 'ready' && jsx('small', { style: muted, children: t('settingsUnavailable') }),
			state?.status === 'ready' && !writable && jsx('small', { style: muted, children: t('readOnly') }),
			row(
				'defaultMode',
				jsx('select', {
					className: 'pp-ghost-select',
					disabled,
					value: config.defaultNewSessionMode ?? 'chat',
					onChange: ({ currentTarget }) => save(['defaultNewSessionMode'], currentTarget.value),
					children: [
						['chat', 'chatMode'],
						['work', 'workMode'],
						['remember', 'rememberMode'],
					].map(([value, label]) => jsx('option', { value, children: t(label) }, value)),
				}),
			),
			row(
				'headerWatermarkHud',
				jsx('select', {
					className: 'pp-ghost-select',
					disabled,
					value: config.headerWatermarkHud ?? 'warn-only',
					onChange: ({ currentTarget }) => save(['headerWatermarkHud'], currentTarget.value),
					children: [
						['warn-only', 'watermarkWarn'],
						['always', 'watermarkAlways'],
						['off', 'watermarkOff'],
					].map(([value, label]) => jsx('option', { value, children: t(label) }, value)),
				}),
			),
			checkbox(['features', 'sideChat'], sideEnabled, 'config.sideChat', { help: 'sideChatHelp' }),
			checkbox(
				['features', 'allowLegacyLocalSideChat'],
				config.features?.allowLegacyLocalSideChat ?? false,
				'config.allowLegacyLocalSideChat',
				{
					help: mode === 'native-owner' ? 'sideChatNativeOwned' : 'sideChatLegacyHelp',
					tone: mode === 'legacy-local-opt-in' ? ui.warn : muted,
				},
			),
			mode === 'non-loopback-denied' &&
				jsx('small', { role: 'alert', style: ui.warn, children: t('sideChatNonLoopback') }),
			mode === 'principal-missing' && jsx('small', { style: muted, children: t('sideChatLegacyBanner') }),
			checkbox(
				['features', 'imagePayloadRecovery'],
				config.features?.imagePayloadRecovery ?? true,
				'config.imagePayloadRecovery',
				{ help: 'imageRecoveryHelp' },
			),
			numberField(
				['compaction', 'keepRecentImagesOnSwitch'],
				config.compaction?.keepRecentImagesOnSwitch ?? 2,
				'config.keepRecentImagesOnSwitch',
				0,
				20,
				1,
				'keepImagesHelp',
			),
			jsxs('details', {
				className: 'pp-disclosure',
				children: [
					jsx('summary', { style: ui.summary, children: t('advanced') }),
					jsxs('div', {
						style: ui.inset,
						children: [
							checkbox(['pinExploreSubagentReadonly'], config.pinExploreSubagentReadonly ?? true, 'pin', {
								help: 'pinHelp',
							}),
							numberField(['auditRingSize'], config.auditRingSize ?? 200, 'ring', 1, 1000, 1, 'ringHelp'),
							...Object.entries(groups).map(([group, fields]) =>
								jsxs(
									'div',
									{
										role: 'group',
										'aria-label': t('config.' + group),
										children: [
											jsx('h5', { style: ui.title, children: t('config.' + group) }),
											...Object.entries(fields).map(([key, fallback]) =>
												checkbox([group, key], config[group]?.[key] ?? fallback, 'config.' + key),
											),
											...(numericFields[group] ?? []).map(([key, fallback, min, max, step]) =>
												numberField(
													[group, key],
													config[group]?.[key] ?? fallback,
													'config.' + key,
													min,
													max,
													step,
												),
											),
											group === 'guardrails' &&
												jsxs('label', {
													className: 'pp-setting-row',
													children: [
														t('config.selfAuditMode'),
														jsx('select', {
															style: ui.input,
															value: config.guardrails?.selfAuditMode ?? 'strict',
															disabled,
															onChange: (e) => save([group, 'selfAuditMode'], e.currentTarget.value),
															children: ['off', 'warn', 'strict'].map((mode) =>
																jsx('option', { value: mode, children: t('config.' + mode) }, mode),
															),
														}),
													],
												}),
										],
									},
									group,
								),
							),
							jsxs('label', {
								className: 'pp-setting-row',
								children: [
									t('config.checkpointDirectory'),
									jsx(
										'input',
										{
											type: 'text',
											style: ui.input,
											defaultValue: config.checkpointDirectory ?? '',
											disabled,
											onBlur: async ({ currentTarget: input }) => {
												const value = config.checkpointDirectory ?? '';
												if (input.value !== value && !(await save(['checkpointDirectory'], input.value)))
													input.value = value;
											},
										},
										config.checkpointDirectory ?? '',
									),
								],
							}),
							jsx('small', { style: muted, children: t('config.hotHelp') }),
						],
					}),
				],
			}),
		],
	});
}

function Audit({ policy, native, t }) {
	const [filter, setFilter] = useState('');
	const counts = {};
	const audits = [
		['policyAudit', policy],
		['audit', native],
	].filter(([, audit]) => audit);
	for (const [, audit] of audits)
		for (const [category, count] of Object.entries(audit.counts))
			counts[category] = (counts[category] ?? 0) + count;
	const categories = Object.keys(counts);
	if (!audits.length) return null;
	return jsxs('section', {
		style: { ...cardStyle, ...ui.stack },
		children: [
			jsx('h4', { style: ui.title, children: t('security') }),
			jsxs('div', {
				style: ui.row,
				children: [
					jsx('div', {
						style: ui.flow,
						children: categories.map((type) =>
							jsx(
								'span',
								{
									style: { ...ui.badge, ...(type === 'sandbox_corrupted' && counts[type] > 0 ? ui.warn : {}) },
									children: t(type) + ' ' + counts[type],
								},
								type,
							),
						),
					}),
					jsx('select', {
						style: ui.input,
						'aria-label': t('filterAll'),
						value: filter,
						onChange: (e) => setFilter(e.currentTarget.value),
						children: [
							jsx('option', { value: '', children: t('filterAll') }),
							...categories.map((type) => jsx('option', { value: type, children: t(type) }, type)),
						],
					}),
				],
			}),
			counts.sandbox_corrupted > 0 && jsx('p', { role: 'alert', style: ui.warn, children: t('diagnose') }),
			...audits.map(([title, audit]) => {
				const recent = audit.recent.filter((event) => !filter || event.type === filter);
				const rows = recent.map(({ timestamp, type, tool, offloaded, kept, fromRoute, toRoute }, index) => {
					const time = new Date(timestamp);
					return jsxs(
						'li',
						{
							children: [
								[
									Number.isFinite(time.getTime()) && time.toLocaleTimeString(),
									t(type),
									tool,
									Number.isInteger(offloaded) && t('imagesOffloaded') + ' ' + offloaded,
									Number.isInteger(kept) && t('imagesKept') + ' ' + kept,
								]
									.filter(Boolean)
									.join(' · '),
								fromRoute &&
									toRoute &&
									jsxs('span', {
										children: [
											' · ' + fromRoute.provider + '/' + fromRoute.model + ' ',
											icon('right'),
											' ' + toRoute.provider + '/' + toRoute.model,
										],
									}),
							],
						},
						index,
					);
				});
				return jsxs(
					'div',
					{
						children: [
							jsx('h5', { style: ui.title, children: t(title) }),
							rows.length
								? jsx('ol', { style: ui.auditList, children: rows })
								: jsx('small', { style: muted, children: t('empty') }),
						],
					},
					title,
				);
			}),
		],
	});
}

function createSideChatStore(ctx) {
	const listeners = new Set(), records = new Map();
	let wingWidth = 380, windowOpen = false, target = '', authority = null, models = [], generation = 0, timer, controller;
	let state = { open: false, phase: 'idle', sessions: [], models: [], modelKey: '', target: '', id: null,
		messages: [], tools: [], busy: false, switchNotice: '', notice: '', draft: '', location: 'header' };
	const empty = () => ({ phase: 'idle', modelKey: '', id: null, requestId: null, messages: [], tools: [],
		busy: false, switchNotice: '', notice: '', draft: '', route: null, stopped: false, archive: [], recovery: [], historyNotice: '' });
	const record = () => target && records.get(target);
	function canStop(r) {
		return Boolean(windowOpen && authority && r?.phase === 'ready' && !r.sending &&
			r.busy && r.id && r.requestId && r.turnGeneration === generation && r.stopping !== generation);
	}
	function emit() {
		const r = record();
		state = { ...empty(), ...r, open: windowOpen && Boolean(target && authority), target, models,
			canStop: canStop(r), sessions: r?.row ? [r.row] : [], location: 'header', wingWidth };
		for (const notify of [...listeners]) notify();
	}
	function set(patch) { const r = record(); if (r) Object.assign(r, patch); emit(); }
	function interrupt() {
		generation++; clearTimeout(timer); timer = undefined; controller?.abort(); controller = undefined;
	}
	function live(id, gen) { return windowOpen && target === id && authority && gen === generation; }
	function begin() { interrupt(); controller = new AbortController(); return generation; }
	async function call(method, request, signal) {
		const caller = authority;
		const rpc = ctx.get('connection')?.rpc;
		if (typeof rpc?.call !== 'function') throw new Error('offline');
		const result = await rpc.call('/api', NAMESPACE + '/' + method,
			{ args: request === undefined ? {} : { request } }, signal);
		if (!result?.ok) {
			if (caller === authority && result?.error?.code === 'remote-access/denied') authorize(null);
			throw new Error('offline');
		}
		return result.value;
	}
	function bind(id, row) {
		if (id === target) {
			if (row && record()) { record().row = { ...record().row, ...row }; emit(); }
			return;
		}
		interrupt(); target = id || '';
		if (target && !records.has(target)) records.set(target, { ...empty(), row: { id: target, ...row } });
		if (target && row) Object.assign(record(), { row: { ...record().row, ...row } });
		if (windowOpen && target && authority) record().phase = 'loading';
		emit();
		if (windowOpen && target && authority) void refresh(true, true);
	}
	function authorize(key) {
		if (key === authority) return;
		const row = record()?.row;
		interrupt(); records.clear(); models = []; authority = key || null;
		if (target) records.set(target, { ...empty(), row: { id: target, title: row?.title } });
		if (!authority) windowOpen = false;
		emit();
		if (windowOpen && target && authority) void refresh(true, true);
	}
	function syncEnvelope(value, id) {
		if (value?.targetSessionId !== id || typeof value.sideSessionId !== 'string') throw new Error('binding mismatch');
		const old = record(), modelKey = value.modelKey ?? '', changed = old.id !== value.sideSessionId;
		let archive = old.archive, historyNotice = old.historyNotice, switchNotice = old.switchNotice;
		if (changed && old.modelKey !== modelKey) {
			archive = []; historyNotice = ''; switchNotice = modelKey ? JSON.parse(modelKey)[1] : old.route?.model || true;
		} else if (changed && old.id) { archive = old.messages.slice(-80); historyNotice = 'expired'; }
		set({ id: value.sideSessionId, requestId: value.requestId, modelKey, archive, historyNotice, switchNotice,
			messages: [...archive, ...(Array.isArray(value.messages) ? value.messages : [])], tools: Array.isArray(value.tools) ? value.tools : [],
			busy: Boolean(value.running), turnGeneration: generation, phase: 'ready', stopped: Boolean(value.stopped),
			stopping: value.running && !changed && value.requestId === old.requestId ? old.stopping : undefined,
			notice: old.notice === 'uncertain' ? 'uncertain' : value.stopped ? 'stopped' : '',
			row: { ...old.row, ...(value.context && { context: value.context }), ...(typeof value.hasRecentError === 'boolean' && { hasRecentError: value.hasRecentError }) } });
	}
	function preserveQuestion(row, text, uncertain) {
		// A rejected request can return to an empty draft. An ambiguous one
		// stays visibly separate, so a subsequent Send cannot replay it.
		if (!uncertain && !row.draft) row.draft = text;
		else row.recovery = [...row.recovery, { text, uncertain }].slice(-20);
		if (uncertain) row.notice = 'uncertain';
	}
	async function refresh(loadModels = false, touch = false) {
		if (!windowOpen || !target || !authority) return;
		const id = target, gen = begin(), signal = controller.signal, before = record();
		if (before.phase !== 'ready') set({ phase: 'loading' });
		else if (state.canStop) emit();
		try {
			const [value, rows, catalog] = await Promise.all([
				call('sidechatResolve', { targetSessionId: id, touch }, signal),
				call('sidechatSessions', undefined, signal),
				loadModels ? call('sidechatModels', undefined, signal).catch(() => null) : null,
			]);
			if (!live(id, gen)) return;
			const row = Array.isArray(rows) && rows.find((row) => row.id === id);
			if (!row || value?.targetSessionId !== id) throw new Error('binding unavailable');
			const route = row.route, previous = before.route;
			const routeChanged = previous && route && (previous.provider !== route.provider || previous.model !== route.model);
			if (catalog) models = (catalog.groups ?? []).filter((group) => Array.isArray(group.models));
			Object.assign(before, { row: { ...before.row, ...row }, route });
			if (value.sideSessionId) {
				syncEnvelope(value, id);
			} else {
				const lost = Boolean(before.id || value.expired);
				if ((routeChanged && !before.modelKey) || value.reason === 'model-changed') {
					set({ id: null, requestId: null, busy: false, tools: [], phase: 'ready', archive: [], messages: [], historyNotice: '', switchNotice: route?.model || true, notice: before.notice === 'uncertain' ? 'uncertain' : '' });
				} else {
					const previous = value.previous?.sideSessionId === before.id && Array.isArray(value.previous.messages)
						? [...before.archive, ...value.previous.messages] : before.messages;
					const archive = lost ? previous.slice(-80) : before.archive;
					set({ id: null, requestId: null, busy: false, tools: [], phase: 'ready', archive,
						...(lost ? { messages: archive, historyNotice: 'expired', notice: before.notice === 'uncertain' ? 'uncertain' : 'expired' } : {}) });
				}
			}
			if (live(id, gen)) timer = setTimeout(() => void (record().busy && record().id ? poll(id, gen) : refresh(false)), record().busy ? 500 : 3000);
		} catch { if (live(id, gen)) { set({ phase: 'offline' }); timer = setTimeout(() => void refresh(false), 3000); } }
	}
	async function poll(id, gen) {
		if (!live(id, gen)) return;
		const sideSessionId = record().id, requestId = record().requestId;
		if (!sideSessionId) return void refresh(false);
		try {
			const value = await call('sidechatPoll', { sideSessionId, targetSessionId: id }, controller?.signal);
			if (!live(id, gen) || record().id !== sideSessionId) return;
			if (value?.targetSessionId !== id || value.sideSessionId !== sideSessionId || value.requestId !== requestId)
				return void refresh(false);
			syncEnvelope(value, id);
			timer = setTimeout(() => void (record().busy ? poll(id, gen) : refresh(false)), record().busy ? 500 : 3000);
		} catch { if (live(id, gen)) { set({ phase: 'offline' }); timer = setTimeout(() => void refresh(false), 3000); } }
	}
	async function open() {
		if (windowOpen || !target || !authority) return;
		windowOpen = true; set({ phase: 'loading' }); await refresh(true, true);
	}
	function close() { windowOpen = false; interrupt(); emit(); }
	async function ask(prompt) {
		if (!windowOpen || !target || !authority || state.sending || state.busy || state.phase !== 'ready' || !prompt?.trim()) return;
		const id = target, gen = begin(), old = record(), sideSessionId = old.id, expectedRequestId = old.requestId;
		const [provider, model] = old.modelKey ? JSON.parse(old.modelKey) : [];
		set({ sending: true, draft: '', notice: '', switchNotice: '' });
		try {
			const value = await call('sidechatAsk', { targetSessionId: id, sideSessionId, expectedRequestId,
				prompt, ...(provider && { modelSelection: { provider, model } }) }, AbortSignal.timeout(15000));
			if (records.get(id) !== old) return;
			if (value?.targetSessionId !== id) throw new Error('binding mismatch');
			if (value.accepted === false) preserveQuestion(old, prompt, false);
			else if (value.accepted !== true || typeof value.sideSessionId !== 'string' || !value.sideSessionId ||
				(value.sideSessionId === sideSessionId && value.requestId === expectedRequestId) ||
				typeof value.requestId !== 'string' || !value.requestId) throw new Error('binding mismatch');
			old.sending = false;
			// A receipt from an earlier view can only trigger a Resolve of the active binding.
			if (!live(id, gen) || !value.accepted) {
				if (target === id && windowOpen) { set({ phase: 'loading' }); await refresh(); }
				return;
			}
			syncEnvelope({ ...value, running: value.running ?? true,
				messages: value.messages ?? (value.sideSessionId === sideSessionId ? old.messages.slice(old.archive.length) : []) }, id);
			await poll(id, gen);
		} catch {
			if (records.get(id) === old) {
				old.sending = false;
				preserveQuestion(old, prompt, true);
				if (target === id && windowOpen) { set({ phase: 'loading' }); await refresh(); }
			}
		}
	}
	async function selectModel(key) {
		if (!target || !authority || !windowOpen || state.sending || key === state.modelKey || state.phase !== 'ready') return;
		if (key && !models.some(group => group.models.some(model => JSON.stringify([group.id, model.id]) === key))) return;
		const id = target, gen = begin(), old = record(), sideSessionId = old.id, requestId = old.requestId;
		set({ phase: 'loading' });
		try {
			const result = await call('sidechatReset', { sideSessionId, requestId, targetSessionId: id });
			if (result?.targetSessionId !== id || result.accepted !== true) {
				if (live(id, gen)) { set({ notice: 'changed' }); void refresh(true); }
				return;
			}
			if (records.get(id) !== old) return;
			const name = key ? JSON.parse(key)[1] : old.route?.model || true;
			const patch = { modelKey: key, id: null, requestId: null, archive: [], messages: [], tools: [], busy: false,
				phase: 'ready', switchNotice: name, notice: '', historyNotice: '', stopped: false };
			if (!live(id, gen)) { if (old.id === sideSessionId && old.requestId === requestId) Object.assign(old, patch); if (target === id) emit(); return; }
			set(patch); timer = setTimeout(() => void refresh(false), 3000);
		} catch { if (live(id, gen)) { set({ phase: 'offline' }); timer = setTimeout(() => void refresh(false), 3000); } }
	}
	async function stopTurn() {
		if (!canStop(record())) return;
		const id = target, gen = begin(), { id: sideSessionId, requestId } = state;
		set({ stopping: gen });
		try {
			const value = await call('sidechatStop', { targetSessionId: id, sideSessionId, requestId });
			if (!live(id, gen)) return;
			if (value?.targetSessionId !== id || value.sideSessionId !== sideSessionId || value.requestId !== requestId)
				throw new Error('turn mismatch');
			if (value.reset) { const archive = [...record().archive, ...(value.messages ?? [])].slice(-80); set({ id: null, requestId: null, messages: archive, archive,
				busy: false, notice: 'reset', historyNotice: 'reset', phase: 'ready', tools: [] }); timer = setTimeout(() => void refresh(false), 3000); }
			else { syncEnvelope(value, id); if (value.running) await poll(id, gen); else timer = setTimeout(() => void refresh(false), 3000); }
		} catch { if (live(id, gen)) { set({ phase: 'offline', stopping: undefined }); timer = setTimeout(() => void refresh(false), 3000); } }
	}
	return {
		subscribe: notify => { listeners.add(notify); return () => listeners.delete(notify); }, getSnapshot: () => state,
		bind, authorize, open, close, ask, refresh, selectModel, stopTurn,
		setWingWidth: width => { wingWidth = Math.max(340, Math.min(480, width)); emit(); },
		setDraft: draft => { if (record()) { record().draft = draft; state = { ...state, draft }; } },
		restoreQuestion: index => { const r = record(), item = r?.recovery[index]; if (!item) return; set({ draft: r.draft + (r.draft ? '\n' : '') + item.text, recovery: r.recovery.filter((_, i) => i !== index) }); },
		dismissQuestion: index => { if (record()) set({ recovery: record().recovery.filter((_, i) => i !== index) }); },
		clearSwitchNotice: () => set({ switchNotice: '' }), clearNotice: () => set({ notice: '' }),
		dispose() { interrupt(); records.clear(); listeners.clear(); },
	};
}
const cardStyle = {
	border,
	borderRadius: 'var(--dsw-radius-md, 12px)',
	padding: '10px 12px',
	background: layer,
};
const ui = {
	stack: { display: 'grid', gap: 12 },
	row: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
	flow: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
	title: { margin: '0 0 4px', fontSize: 13, fontWeight: 600 },
	badge: {
		display: 'inline-block',
		padding: '2px 8px',
		borderRadius: 999,
		fontSize: 11,
		border: cardStyle.border,
	},
	btn: {
		padding: '4px 10px',
		borderRadius: 7,
		fontSize: 12,
		cursor: 'pointer',
		color: 'inherit',
		background: 'transparent',
		border: cardStyle.border,
	},
	btnPrimary: {
		padding: '5px 12px',
		borderRadius: 7,
		fontSize: 12,
		fontWeight: 600,
		cursor: 'pointer',
		background: primary,
		color: '#fff',
		border: 0,
	},
	chip: {
		padding: '3px 9px',
		borderRadius: 999,
		fontSize: 11,
		cursor: 'pointer',
		color: 'inherit',
		background: cardStyle.background,
		border: cardStyle.border,
	},
	input: {
		padding: '4px 8px',
		borderRadius: 6,
		fontSize: 12,
		maxWidth: '100%',
		background: canvas,
		color: 'inherit',
		border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,.16))',
	},
	fieldset: { ...cardStyle, display: 'grid', gap: 6, margin: 0, minWidth: 0 },
	summary: { ...muted, cursor: 'pointer', fontSize: 12 },
	inset: { display: 'grid', gap: 8, marginTop: 8 },
	success: { color: 'var(--dsw-alias-state-success-primary, currentColor)' },
	warn: { color: 'var(--dsw-alias-state-warn-primary, #d97706)' },
	error: { color: 'var(--dsw-alias-state-error-primary, currentColor)' },
	bubbleError: { ...cardStyle, borderColor: 'var(--dsw-alias-state-error-primary, currentColor)' },
	presetGrid: { display: 'grid', gap: 6, margin: 0 },
	auditList: { maxHeight: '16rem', overflowY: 'auto', margin: 0 },
	flush: { margin: 0 },
	message: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
	meter: { width: '100%', accentColor: primary },
};
const drawerStyle = {
	position: 'fixed',
	top: 'var(--dsh-frame-chrome-top, 0px)',
	right: 0,
	bottom: 0,
	zIndex: 990,
	width: 'min(390px, 94vw)',
	boxSizing: 'border-box',
	overflow: 'hidden',
	background: canvas,
	color: 'var(--dsw-alias-label-primary, CanvasText)',
	borderLeft: border,
	boxShadow: 'var(--dsw-elevation-prominent, -8px 0 28px rgba(0,0,0,.18))',
	flexDirection: 'column',
	display: 'flex',
	pointerEvents: 'auto',
};
function installStyles() {
	if (typeof document === 'undefined' || document.querySelector('style[data-pp-ui]')) return;
	const style = document.createElement('style');
	style.dataset.ppUi = '';
	style.textContent = `
		[data-row-key^="session:sidechat:"], [data-conversation-session^="sidechat:"][data-conversation-content] { display: none !important; }
		.pp-edge, .pp-wing-collapse { position: absolute; top: 50%; transform: translateY(-50%); z-index: 41; width: 16px; height: 56px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 9px 0 0 9px; border: ${border}; background: ${layer}; color: inherit; }
		.pp-edge { right: 0; transition: width .16s ease, padding .16s ease; }
		.pp-edge::before { content: ''; position: absolute; inset: 0 0 0 -20px; }
		.pp-edge-tip { display: inline-block; max-width: 0; opacity: 0; overflow: hidden; white-space: nowrap; font-size: 12px; transition: max-width .16s ease, opacity .14s ease; }
		.pp-edge:hover, .pp-edge:focus-visible { width: auto; padding: 0 10px 0 8px; gap: 6px; }
		.pp-edge:hover .pp-edge-tip, .pp-edge:focus-visible .pp-edge-tip { max-width: 160px; opacity: 1; }
		@media (prefers-reduced-motion: reduce) { .pp-edge, .pp-edge-tip { transition: none; } }
		.pp-wing-collapse { display: grid; place-items: center; cursor: pointer; }
		.pp-wing-resize { position: absolute; top: 0; bottom: 0; width: 8px; z-index: 42; cursor: col-resize; background: transparent; touch-action: none; }
		.pp-wing-resize:hover, .pp-wing-resize:focus-visible { background: var(--dsw-alias-state-business-primary, ${primary}); opacity: .45; }
		.pp-wing-collapse[hidden], .pp-wing-resize[hidden] { display: none !important; }
		.pp-side-recovery:empty { display: none; }
		.pp-side-recovery-row { margin: 5px 0; padding: 6px; border: ${border}; border-radius: 8px; max-height: 160px; overflow: auto; }
		.pp-side-recovery-row p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 5px 0; }
		[data-pp-wing-layout='push'] > [data-side='right'] { right: var(--pp-wing-inset, 0px); }
		.pp-wing-bound { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 4px 12px; min-width: 0; }
		[data-pp-dot-primary] { display: none !important; }
		.pp-dot-send { width: 32px; height: 32px; display: inline-grid; place-items: center; border: 0; border-radius: 50%; background: ${primary}; color: white; cursor: pointer; }
		.pp-dot-send:disabled { opacity: .45; cursor: default; }
		.pp-dot-turn { font-size: 12px; color: var(--dsw-alias-label-tertiary); }
		.pp-dot-turn:empty { display: none; }
		.pp-dot-turn button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; padding: 3px 6px; }
		.pp-dot-recovery { white-space: pre-wrap; overflow-wrap: anywhere; padding: 6px 8px; border: ${border}; border-radius: 10px; }
		.pp-dot-worker { font-size: 12px; padding: 6px 10px; color: var(--dsw-alias-label-secondary); background: ${layer}; border-radius: 10px; }
		.pp-dot-worker-line { display: flex; align-items: center; gap: 8px; }
		.pp-dot-worker-line span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pp-dot-worker button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-drawer { font: 13px/1.45 var(--dsw-font-family, system-ui); }
		.pp-drawer[hidden], .pp-drawer [hidden], .pp-launch[hidden] { display: none !important; }
		.pp-drawer:not([hidden]) { animation: pp-slide .2s ease-out; }
		@keyframes pp-slide { from { transform: translateX(100%); } }
		.pp-drawer button, .pp-launch { cursor: pointer; font: inherit; }
		.pp-icon-svg { width: 1.1em; height: 1.1em; flex: none; vertical-align: -.15em; }
		.pp-icon, .pp-send { display: inline-grid; place-items: center; }
		.pp-launch, .pp-pill, .pp-dot-link, .pp-mode-segment > button { display: inline-flex; align-items: center; gap: 5px; }
		.pp-drawer button:disabled { opacity: .48; cursor: default; }
		.pp-drawer button:hover:not(:disabled), .pp-launch:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-drawer :focus-visible, .pp-launch:focus-visible, .pp-settings :focus-visible {
			outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 2px;
		}
		.pp-drawer :is(.pp-header,.pp-context-bar,.pp-gauge,.pp-tools,.pp-footer) { flex: 0 0 auto; }
		.pp-header { display: flex; align-items: center; gap: 6px; border-bottom: ${border}; justify-content: space-between; padding: 9px 12px; white-space: nowrap; }
		.pp-header > div, .pp-context-bar, .pp-composer-bar { display: flex; align-items: center; gap: 6px; }
		.pp-header > div:last-child { flex: none; }
		.pp-title-mark { color: var(--dsw-alias-state-business-primary, ${primary}); }
		.pp-readonly { background: ${layer}; }
		.pp-context-bar { padding: 5px 12px; border-bottom: ${border}; background: ${layer}; }
		.pp-context-bar select, .pp-composer-bar select { flex: 1; min-width: 0; }
		.pp-ghost-select { font: inherit; font-size: 12px; padding: 3px 5px; border: 0; border-radius: 6px;
			background: transparent; color: inherit; cursor: pointer; text-overflow: ellipsis; }
		.pp-ghost-select:hover, .pp-strip button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-ghost-select :is(option,optgroup) { background-color: ${canvas}; }
		.pp-compat { background: var(--dsw-alias-state-warn-tertiary, rgba(217,119,6,.12)); }
		.pp-header .pp-readonly,.pp-header .pp-compat { border: 0; padding-inline: 5px; font-size: 10px; }
		.pp-icon { border: 0; background: transparent; color: inherit; padding: 0; width: 28px; height: 28px; border-radius: 8px; }
		.pp-gauge { padding: 8px 12px; background: ${layer}; border-bottom: ${border}; font-size: 11px; }
		.pp-gauge-toggle { font-family: ${mono} !important; font-variant-numeric: tabular-nums; }
		.pp-tools { align-self: flex-start; margin: 8px 14px 0; max-width: calc(100% - 28px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pp-log { flex: 1 1 auto; overflow-y: auto; min-height: 0; display: flex; flex-direction: column; gap: 17px; padding: 14px;
			scrollbar-width: thin; scrollbar-color: var(--dsh-scrollbar-thumb, rgba(127,127,127,.36)) transparent; }
		.pp-welcome { margin: auto 0; text-align: center; }
		.pp-welcome p { max-width: 30ch; margin: 10px auto 14px; }
		.pp-mark { display: inline-grid; place-items: center; width: 42px; height: 42px; border-radius: 14px; background: ${layer}; font-size: 20px; }
		.pp-quick { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 6px; padding: 0 6px; }
		.pp-quick button { border-radius: 10px; text-align: start; min-height: 38px; }
		.pp-strip { display: flex; gap: 5px; overflow-x: auto; scrollbar-width: thin; margin-bottom: 6px; padding: 3px; }
		.pp-drawer .pp-strip button { flex: none; white-space: nowrap; border: 0; background: transparent; color: var(--dsw-alias-label-tertiary, currentColor); }
		.pp-drawer .pp-strip button:hover:not(:disabled) { color: var(--dsw-alias-label-primary, currentColor); }
		.pp-chip[data-recent-error]::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-inline-end: 4px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d97706); }
		.pp-user { align-self: flex-end; max-width: 87%; padding: 8px 12px; border-radius: var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 6px var(--dsw-radius-xl, 20px); background: var(--dsw-specific-bubble, var(--dsw-alias-interactive-bg-hover, ${layer})); white-space: pre-wrap; overflow-wrap: anywhere; }
		.pp-advisor { line-height: 1.65; overflow-wrap: anywhere; }
		.pp-footer { padding: 0 10px 10px; }
		.pp-drawer :is(.pp-status,.pp-offline) { display: block; margin: 4px 6px; }
		.pp-drawer :is(.pp-status,.pp-offline,.pp-copy-error):empty { display: none; }
		.pp-status[data-busy]::before { content: ''; display: inline-block; width: 6px; height: 6px; border-radius: 50%;
			background: currentColor; margin-inline-end: 5px; animation: pp-pulse 1.2s ease-in-out infinite; }
		@keyframes pp-pulse { 50% { opacity: .35; } }
		.pp-composer { border: ${border}; border-radius: var(--dsw-radius-xl, 20px); background: var(--dsw-specific-input-major, ${layer});
			box-shadow: var(--dsw-elevation-soft, none); padding: 8px; }
		.pp-composer:focus-within { border-color: var(--dsw-focus-ring-color, Highlight); }
		.pp-composer textarea { display: block; box-sizing: border-box; width: 100%; border: 0; color: inherit; background: transparent;
			resize: none; overflow-y: auto; padding: 2px 4px; font: inherit; line-height: 1.45; outline: none; }
		.pp-composer textarea:focus-visible { outline: none; }
		.pp-composer .pp-send { width: 32px; height: 32px; flex: none; border-radius: 50%; padding: 0; font-size: 17px; }
		.pp-drawer .pp-send:hover:not(:disabled), .pp-settings .pp-primary:hover { background: var(--dsw-alias-button-info-hover, ${primary}) !important; }
		.pp-drawer .pp-send[data-stopping] { background: var(--dsw-alias-state-error-primary, #c43849) !important; }
		.pp-drawer .pp-insert:hover { background: var(--dsw-alias-button-info-hover, ${primary}); }
		.pp-switch-notice { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 8px;
			margin: 8px 12px 0; padding: 3px 8px; border: .5px solid var(--dsw-alias-border-l2); border-radius: 10px;
			background: ${layer}; font-size: 12px; }
		.pp-md p { white-space: pre-wrap; margin: 0 0 .6rem; }
		.pp-md :last-child { margin-bottom: 0; }
		.pp-md ul { margin: .25rem 0 .6rem; padding-inline-start: 20px; list-style: disc; }
		.pp-md code { font: .92em ${mono}; padding: 1px 4px; border-radius: 4px; background: ${layer}; }
		.pp-md pre { margin: .45rem 0 .6rem; border: ${border}; border-radius: var(--dsw-radius-md, 12px); padding: 9px 10px; overflow-x: auto; background: ${markdownSurface}; }
		.pp-md pre code { background: transparent; padding: 0; white-space: pre; }
		.pp-settings { padding: 4px 2px; }
		.pp-settings > div:first-child { padding-bottom: 10px; border-bottom: ${border}; }
		.pp-settings > small { display: block; padding: 6px 0; }
		.pp-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 12px;
			padding: 14px 0; border-bottom: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.22)); font-size: 14px; }
		.pp-setting-row small { display: block; margin-top: 3px; font-size: 12px; font-weight: normal; }
		.pp-setting-row .pp-number { width: 6em; font-family: ${mono}; }
		.pp-switch { appearance: none; flex: none; margin: 0; width: 40px; height: 24px; padding: 2px; border: 0;
			border-radius: 100px; background: var(--dsw-alias-border-l3, #888); cursor: pointer; transition: background-color .15s ease; }
		.pp-switch::before { content: ''; display: block; width: 20px; height: 20px; background: #fff;
			border-radius: 50%; box-shadow: 0 1px 3px rgba(0,0,0,.22); transition: transform .15s ease; }
		.pp-switch:checked { background: var(--dsw-alias-state-business-primary, ${primary}); }
		.pp-switch:checked::before { transform: translateX(16px); }
		.pp-switch:disabled { opacity: .5; cursor: default; }
		.pp-disclosure { margin-top: 10px; background: ${layer}; padding: 12px; border-radius: var(--dsw-radius-md, 12px); }
		.pp-disclosure[open] > summary { margin-bottom: 10px; }
		.pp-mode-dock { display: grid; justify-items: center; gap: 10px; margin: 8px 0; font: 13px/1.4 var(--dsw-font-family, system-ui); }
		.pp-suggestions { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; }
		.pp-pill, .pp-mode-segment > button { font: inherit; color: inherit; cursor: pointer; }
		.pp-pill { padding: 4px 10px; border-radius: 999px; border: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.22)); background: ${canvas}; }
		.pp-pill:hover, .pp-mode-segment > button:hover { background: ${layer}; }
		.pp-mode-segment { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px;
			padding: 3px; border: .5px solid var(--dsw-alias-border-l2); background: ${layer}; border-radius: 999px; }
		.pp-mode-segment > button { padding: 5px 10px; border: .5px solid transparent; border-radius: 999px; background: transparent; }
		.pp-mode-segment > button[aria-pressed="true"] { background: ${canvas}; font-weight: 600;
			border-color: var(--dsw-alias-border-l2); box-shadow: 0 1px 3px rgba(0,0,0,.09); }
		.pp-mode-dock button:disabled { opacity: .5; cursor: default; }
		.pp-mode-popover { position: absolute; z-index: 992; inset: calc(100% + 5px) 0 auto auto;
			min-width: min(260px, 84vw); max-width: 88vw; padding: 9px; border: .5px solid var(--dsw-alias-border-l2);
			max-height: min(60vh, 420px); overflow: auto;
			background: ${canvas}; border-radius: var(--dsw-radius-md, 12px); box-shadow: var(--dsw-elevation-prominent, var(--dsw-elevation-soft)); }
		.pp-mode-popover details { margin-top: 5px; border-top: ${border}; padding-top: 6px; }
		.pp-mode-popover summary { cursor: pointer; padding: 4px; }
		.pp-mode-option { display: flex; gap: 8px; justify-content: space-between; text-align: start;
			width: 100%; padding: 6px; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-mode-option:hover, .pp-mode-option[aria-pressed="true"] { background: ${layer}; border-radius: 7px; }
		.pp-mode-option small { display: block; font-size: 11px; color: var(--dsw-alias-label-secondary); }
		.pp-option-meta { text-align: end; white-space: nowrap; }
		.pp-option-meta .pp-readonly { border-radius: 999px; padding-inline: 5px; }
		.pp-dot-link { background: transparent; color: var(--dsw-alias-label-secondary); border: 0; cursor: pointer; font: inherit; }
		.pp-dot-memory, .pp-session-hud { position: relative; }
		.pp-session-hud { display: flex; align-items: center; gap: 4px; font-size: 12px; }
		.pp-hud-readonly { cursor: default; color: var(--dsw-alias-label-secondary); }
		.pp-session-hud [data-tone="warn"] { color: var(--dsw-alias-state-warn-primary, #9b5900); }
		.pp-session-hud [data-tone="trigger"] { color: var(--dsw-alias-state-error-primary, #b23b49); }
		.pp-hud-panel { min-width: min(310px, 84vw); white-space: normal; }
		.pp-hud-panel ul { list-style: none; padding: 0; }
		.pp-hud-panel li { border-top: .5px solid var(--dsw-alias-border-l2); padding: 4px 0; overflow-wrap: anywhere; }
		.pp-hud-panel li small { display: block; color: var(--dsw-alias-label-secondary); }
		.pp-hud-panel progress { max-width: 75%; accent-color: ${primary}; }
		.pp-dot-memory .pp-mode-popover { max-height: 50vh; overflow: auto; min-width: min(340px, 84vw); }
		.pp-memory-pane { display: grid; gap: 8px; white-space: normal; }
		.pp-memory-pane textarea { box-sizing: border-box; width: 100%; max-height: 26vh; resize: vertical; padding: 7px;
			border: .5px solid var(--dsw-alias-border-l2); border-radius: 8px; background: ${layer}; color: inherit; font: 12px ${mono}; }
		.pp-memory-pane .pp-md { overflow-wrap: anywhere; }
		.pp-mode-dock :focus-visible, .pp-dot-memory :focus-visible, .pp-session-hud :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, Highlight); }
		.pp-composer-bar, [data-composer-card] [class$="_row"]:has(>[class$="_tools"]) {
			border-top: .5px solid var(--dsw-alias-border-l1, rgba(127,127,127,.16)); padding-top: 8px;
		}
		.pp-composer-bar select.pp-model-pill, [data-composer-card] button[aria-haspopup="menu"][class$="_trigger"] {
			border-radius: 999px; height: 30px; padding: 0 10px 0 11px; border: .5px solid var(--dsw-alias-border-l2);
			background: ${layer};
		}
		[id$="-menu"][class$="_menu"] { border-radius: var(--dsw-radius-md, 12px); }
		@supports (appearance: base-select) {
			.pp-model-pill, .pp-model-pill::picker(select) { appearance: base-select; }
			.pp-model-pill::picker(select) { border: ${border}; color: inherit; background: ${canvas};
				border-radius: var(--dsw-radius-md, 12px); padding: 4px; }
			.pp-model-pill option { border-radius: 6px; padding: 5px; }
			.pp-model-pill option:hover { background: ${layer}; }
		}
		@media (max-width: 370px) { .pp-header { gap: 4px; padding-inline: 8px; } .pp-composer-bar small { display: none; } }
		@media (prefers-reduced-motion: reduce) { .pp-drawer:not([hidden]), .pp-status[data-busy]::before { animation: none; } }
	`;
	document.head.append(style);
	return () => style.remove();
}

function makeElement(doc, tag, text, style = {}) {
	const node = doc.createElement(tag);
	if (text != null) node.textContent = text;
	for (const [key, value] of Object.entries(style)) {
		node.style[key] =
			typeof value === 'number' && !['zIndex', 'flex', 'fontWeight'].includes(key) ? value + 'px' : value;
	}
	return node;
}
function mountGauge(host, showThresholds = false) {
	const el = (tag, style) => makeElement(host.ownerDocument, tag, null, style);
	const label = el('div');
	const track = el('div', { position: 'relative' });
	const meter = el('progress', ui.meter);
	const markers = [ui.warn, ui.error].map(({ color }) =>
		el('span', {
			position: 'absolute',
			width: 2,
			top: 0,
			bottom: 0,
			background: color,
		}),
	);
	track.append(meter, ...markers);
	const hint = el('small');
	const thresholds = el('small', muted);
	host.append(label, track, thresholds, hint);
	return (value, t) => {
		track.hidden = value?.used == null;
		label.textContent = track.hidden
			? t('contextUnknown')
			: `${t('contextBudget')} · ${Math.round(value.used / 1000)}K / ${Math.round(value.budget / 1000)}K · ${Math.round(value.ratio * 100)}%`;
		const level = value?.level;
		hint.textContent = level === 'trigger' ? t('compressHint') : level === 'warning' ? t('contextWarn') : '';
		hint.style.color = (level === 'trigger' ? ui.error : ui.warn).color;
		thresholds.textContent =
			showThresholds && !track.hidden
				? Math.round(100 * value.warnRatio) +
					'% ' +
					t('gaugeWarning') +
					' · ' +
					Math.round(100 * value.triggerRatio) +
					'% ' +
					t('gaugeCheckpoint')
				: '';
		if (track.hidden) return;
		meter.setAttribute('aria-label', t('contextBudget'));
		meter.max = value.budget;
		meter.value = Math.min(value.used, value.budget);
		meter.style.accentColor = (
			level === 'trigger' ? ui.error : level === 'warning' ? ui.warn : ui.success
		).color;
		[value.warnRatio, value.triggerRatio].forEach((ratio, index) => {
			const percent = Math.round(100 * ratio) + '%';
			markers[index].style.left = markers[index].title = percent;
		});
	};
}
function Gauge({ value, t }) {
	const ref = useRef(null);
	const update = useRef(null);
	useEffect(() => {
		update.current ??= mountGauge(ref.current);
		update.current(value, t);
	}, [value, t]);
	return jsx('div', { ref, style: cardStyle });
}
function SwarmPanel({ sessions, t }) {
	if (!sessions?.length) return null;
	return jsx('section', {
		style: ui.stack,
		children: sessions.map((session) => {
			const {
				context,
				swarm,
				subagents = [],
				swarmPersistence,
				missingBillionTools = [],
				verification,
			} = session;
			return jsxs(
				'article',
				{
					style: ui.fieldset,
					children: [
						jsxs('header', {
							style: ui.flow,
							children: [
								jsx('strong', { style: ui.badge, children: sessionLabel(session) }),
								swarmPersistence &&
									jsx('small', {
										style: ui.badge,
										children: t('journalMode') + ' · ' + swarmPersistence,
									}),
							],
						}),
						jsx(Gauge, { value: context, t }),
						verification?.completionIssue &&
							jsx('p', {
								role: 'alert',
								style: { ...ui.bubbleError, ...ui.warn, margin: 0 },
								children: t('blockedAudit') + ' · ' + verification.completionIssue,
							}),
						missingBillionTools.length > 0 &&
							jsx('small', {
								style: muted,
								children: t('missingBili') + ' · ' + missingBillionTools.join(', '),
							}),
						subagents.length > 0 && jsx('h4', { style: ui.title, children: t('subagents') }),
						...subagents.map((child) =>
							jsxs(
								'small',
								{
									style: ui.flow,
									children: [
										jsx('span', { style: ui.badge, children: child.role }),
										jsxs('span', {
											style:
												child.status === 'running' ? ui.success : child.status === 'idle' ? muted : ui.warn,
											children: [icon('pulse'), ' ' + child.status],
										}),
										[child.id.slice(0, 12), child.recentAction].filter(Boolean).join(' · '),
									],
								},
								child.id,
							),
						),
						jsx('h4', { style: ui.title, children: t('swarmBoard') }),
						!swarm?.tasks?.length && jsx('small', { style: muted, children: t('emptySwarm') }),
						...(swarm?.tasks ?? []).map((task) =>
							jsxs(
								'small',
								{
									style: ui.flow,
									children: [
										jsx('code', { children: task.id }),
										[task.role, task.status, task.verified && t('verified')].filter(Boolean).join(' · '),
										task.dependsOn?.length > 0 && '← ' + task.dependsOn.join(', '),
										task.reviewNote &&
											jsx('span', {
												style: {
													flexBasis: '100%',
													marginLeft: 12,
													overflowWrap: 'anywhere',
													...(task.status === 'changes_requested' ? ui.warn : muted),
												},
												children: t('reviewNote') + ': ' + task.reviewNote,
											}),
									],
								},
								task.id,
							),
						),
						...(swarm?.leases ?? []).map((lease) =>
							jsx(
								'small',
								{
									style: { ...muted, ...ui.message },
									children: `${lease.taskId} · ${lease.writeScopes.join(', ') || lease.role}`,
								},
								lease.taskId,
							),
						),
					],
				},
				session.id,
			);
		}),
	});
}
// Model text is data. Only these fixed elements can be emitted.
function renderMarkdown(doc, text) {
	const fragment = doc.createDocumentFragment();
	const element = (tag, content) => makeElement(doc, tag, content);
	function inline(parent, source) {
		const pattern = /`([^`\n]+)`|\*\*([^*\n]+)\*\*/g;
		let end = 0;
		for (const match of source.matchAll(pattern)) {
			parent.append(
				source.slice(end, match.index),
				element(match[1] ? 'code' : 'strong', match[1] ?? match[2]),
			);
			end = match.index + match[0].length;
		}
		parent.append(source.slice(end));
	}
	const lines = text.replaceAll('\r\n', '\n').split('\n');
	const fence = /^ {0,3}```([^\n`]*)$/;
	const bullet = /^\s*[-*+]\s+(.*)$/;
	for (let i = 0; i < lines.length; ) {
		if (!lines[i].trim()) {
			i++;
		} else if (fence.test(lines[i])) {
			const code = [];
			i++;
			while (i < lines.length && !/^ {0,3}```\s*$/.test(lines[i])) code.push(lines[i++]);
			i++;
			const pre = element('pre');
			pre.append(element('code', code.join('\n')));
			fragment.append(pre);
		} else if (bullet.test(lines[i])) {
			const list = element('ul');
			while (i < lines.length && bullet.test(lines[i])) {
				const item = element('li');
				inline(item, bullet.exec(lines[i++])[1]);
				list.append(item);
			}
			fragment.append(list);
		} else {
			const parts = [lines[i++]];
			while (i < lines.length && lines[i].trim() && !bullet.test(lines[i]) && !fence.test(lines[i]))
				parts.push(lines[i++]);
			const paragraph = element('p');
			inline(paragraph, parts.join('\n'));
			fragment.append(paragraph);
		}
	}
	return fragment;
}

const chipKeys = ['chipProgress', 'chipError', 'chipSteer', 'chipRisk', 'chipSwarm'];
const sessionLabel = (row) => [row.preset, row.id.slice(0, 12)].filter(Boolean).join(' · ');

// Native slots and the DOM fallback use the same renderer.
// Both supported RCs publish these exact conversation-content and scroll
// markers. The sticky composer is INSIDE the scrollport, not its sibling.
function mountWingLayout(host, launch, drawer, collapse, resize, sidechat, boundSessionId) {
	const doc = host.ownerDocument, win = doc.defaultView;
	const visible = node => node?.isConnected && node.getClientRects().length > 0;
	const one = (root, selector) => {
		const rows = [...root.querySelectorAll(selector)].filter(visible);
		return rows.length === 1 ? rows[0] : null;
	};
	let root, saved, observer, rightObserver, rightColumn, dragging = false, allowed = false, originalPadding = 0, drawerState;
	function restore() {
		observer?.disconnect(); rightObserver?.disconnect();
		observer = rightObserver = rightColumn = undefined;
		if (root) {
			for (const [key, value] of Object.entries(saved)) {
				if (value[0]) root.style.setProperty(key, value[0], value[1]); else root.style.removeProperty(key);
			}
			delete root.dataset.ppWingLayout;
			host.append(launch, drawer, collapse, resize); root = undefined;
		}
		launch.classList.remove('pp-edge'); drawer.classList.remove('pp-wing');
		collapse.hidden = resize.hidden = true; dragging = false;
		Object.assign(drawer.style, drawerStyle);
		delete drawer.dataset.wingMode;
	}
	function locate() {
		// Start from the scoped header and only accept the exact visible
		// conversation body in the same ancestor. Never pick another tab.
		for (let node = host.parentElement; node && node !== doc.body && node !== doc.documentElement; node = node.parentElement) {
			const candidates = [...node.querySelectorAll('[data-conversation-content][data-conversation-session]')]
				.filter(body => visible(body) && body.dataset.conversationSession === boundSessionId);
			if (candidates.length > 1) return null;
			const body = candidates[0];
			if (!body) continue;
			const scroll = one(body, '[data-conversation-scroll]'), seat = one(body, '[data-composer-seat]');
			if (!scroll || !seat || !scroll.contains(seat) || body.clientWidth < 280 || body.clientHeight < 160) return null;
			return body;
		}
		return null;
	}
	function update(next = allowed) {
		allowed = next;
		if (!allowed) { restore(); return; }
		if (root && (!visible(root) || root.dataset.conversationSession !== boundSessionId)) restore();
		if (!root) {
			const node = locate();
			if (!node) return; // the scoped header is the only fallback
			root = node;
			saved = Object.fromEntries(['position', 'padding-inline-end', 'box-sizing', '--pp-wing-w', '--pp-wing-inset'].map(key => [key, [root.style.getPropertyValue(key), root.style.getPropertyPriority(key)]]));
			originalPadding = parseFloat(win.getComputedStyle(root).paddingInlineEnd) || 0;
			if (win.getComputedStyle(root).position === 'static') root.style.position = 'relative';
			root.style.boxSizing = 'border-box';
			root.append(launch, drawer, collapse, resize);
			launch.classList.add('pp-edge'); drawer.classList.add('pp-wing');
			if (typeof win.ResizeObserver === 'function') { observer = new win.ResizeObserver(() => update()); observer.observe(root); }
		rightColumn = doc.querySelectorAll('[data-rightbar-col]')[0];
		if (rightColumn && typeof win.MutationObserver === 'function') {
			rightObserver = new win.MutationObserver(() => update());
			rightObserver.observe(rightColumn, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-hidden'] });
			if (rightColumn.parentElement) rightObserver.observe(rightColumn.parentElement, { attributes: true, attributeFilter: ['data-rightbar-collapsed', 'data-rightbar-fullscreen'] });
		}

		}
		const open = !drawer.hidden, width = sidechat.getSnapshot().wingWidth ?? 380;
		const nativeRightbar = [...(rightColumn?.children ?? [])].some(el => visible(el) && el.getBoundingClientRect().width > 0 && el.getAttribute('aria-hidden') !== 'true') || [...doc.querySelectorAll('[data-rightbar-fullscreen], [data-rightbar-open="true"], [data-slot="rightbar"]')].some(visible);
		const push = open && !nativeRightbar && root.clientWidth - originalPadding - width >= 640;
		const inset = open && push ? width : 0;
		root.dataset.ppWingLayout = open ? (push ? 'push' : 'overlay') : 'closed';
		root.style.setProperty('--pp-wing-w', width + 'px'); root.style.setProperty('--pp-wing-inset', inset + 'px');
		root.style.paddingInlineEnd = originalPadding + inset + 'px';
		Object.assign(drawer.style, { position: 'absolute', top: '0', bottom: '0', right: '0',
			width: push ? width + 'px' : 'min(390px, 94vw, 100%)', zIndex: '40',
			background: push ? canvas : 'var(--dsw-alias-bg-overlay, ' + canvas + ')',
			backdropFilter: push ? 'none' : 'blur(16px)', boxShadow: push ? 'none' : drawerStyle.boxShadow });
		drawer.dataset.wingMode = push ? 'push' : 'overlay';
		collapse.hidden = !open; resize.hidden = !push;
		const edge = push ? width : Math.min(390, win.innerWidth * 0.94, root.clientWidth);
		collapse.style.right = edge + 'px'; resize.style.right = Math.max(0, width - 4) + 'px';
		// No modal focus trap: SideChat is intentionally nonmodal, including
		// overlay mode. Esc returns focus to the scoped opening control.
		if (drawerState !== open) { drawerState = open; launch.setAttribute('aria-expanded', String(open)); }
	}
	function pointerDown(event) { if (resize.hidden) return; dragging = true; resize.setPointerCapture(event.pointerId); }
	function pointerMove(event) {
		if (dragging && root) { sidechat.setWingWidth(Math.round(root.getBoundingClientRect().right - event.clientX)); update(); }
	}
	function pointerEnd() { dragging = false; }
	resize.addEventListener('pointerdown', pointerDown); resize.addEventListener('pointermove', pointerMove);
	resize.addEventListener('pointerup', pointerEnd); resize.addEventListener('pointercancel', pointerEnd);
	resize.addEventListener('lostpointercapture', pointerEnd);
	resize.addEventListener('keydown', event => {
		if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
		event.preventDefault(); sidechat.setWingWidth((sidechat.getSnapshot().wingWidth ?? 380) + (event.key === 'ArrowLeft' ? 10 : -10)); update();
	});
	const onResize = () => update(); win.addEventListener('resize', onResize);
	return { update, dispose() { allowed = false; win.removeEventListener('resize', onResize); restore(); } };
}
function sideHandoffBrief(t, title, id, messages, tools, reply) {
	const clip = (value, limit) => [...String(value ?? '').trim()].slice(0, limit).join('');
	const question = messages.findLast(m => m.role === 'user')?.text;
	const points = reply.split(/\n+/).map(line => line.replace(/^\s*(?:[-*#>]+|\d+\.)\s*/, '').trim()).filter(Boolean);
	const evidence = [...new Set(tools.map(row => row.tool).filter(Boolean))].slice(0, 5).join(', ');
	return [
		t('handoffPrefix') + clip(title, 140) + t('handoffSuffix'), t('handoffSource') + id,
		'', t('handoffQuestion') + clip(question, 240), t('handoffBody'),
		...points.slice(0, 3).map(line => '• ' + clip(line, 260)),
		...(evidence ? [t('handoffEvidence') + clip(evidence, 160)] : []), t('handoffNext'),
	].join('\n');
}

function mountSideChat(host, { sidechat, status: source, locale, t, fillComposer, dot, activeSession, sessionRow }, boundSessionId) {
	const doc = host.ownerDocument;
	const element = (tag, className, style) => {
		const node = makeElement(doc, tag, null, style);
		if (className) node.className = className;
		return node;
	};
	const button = (className, action, style) => {
		const node = element('button', className, style);
		node.type = 'button';
		node.addEventListener('click', action);
		return node;
	};
	const launch = button('pp-launch', () => void sidechat.open(), ui.chip);
	const drawer = element('aside', 'pp-drawer', drawerStyle);
	drawer.setAttribute('role', 'dialog');
	drawer.tabIndex = -1;
	drawer.hidden = launch.hidden = true;
	const collapse = button('pp-wing-collapse', () => { sidechat.close(); launch.focus(); });
	collapse.append(icon('chevronRight', doc)); collapse.hidden = true; collapse.setAttribute('aria-label', t('close'));
	const resize = element('div', 'pp-wing-resize'); resize.hidden = true; resize.tabIndex = 0;
	resize.setAttribute('role', 'separator'); resize.setAttribute('aria-orientation', 'vertical');
	resize.setAttribute('aria-label', t('sideChatTitle'));
	host.append(launch, drawer, collapse, resize);
	const layout = mountWingLayout(host, launch, drawer, collapse, resize, sidechat, boundSessionId);

	const heading = element('header', 'pp-header');
	const identity = element('div');
	const controls = element('div');
	const title = element('strong');
	const star = icon('panel', doc);
	star.classList.add('pp-title-mark');
	const badge = element('span', 'pp-readonly', { ...ui.badge, ...ui.success });
	const compatBadge = element('span', 'pp-compat', { ...ui.badge, ...ui.warn });
	identity.append(star, title, badge, compatBadge);
	const contextBar = element('small', 'pp-wing-bound', muted);

	const gauge = element('div', 'pp-gauge');
	gauge.hidden = true;
	const updateGauge = mountGauge(gauge, true);
	const toggle = button('pp-gauge-toggle', () => setGauge(gauge.hidden), ui.chip);
	function setGauge(expanded) {
		gauge.hidden = !expanded;
		toggle.setAttribute('aria-expanded', String(expanded));
	}
	setGauge(false);
	const close = button('pp-icon', () => void sidechat.close());
	close.append(icon('close', doc));
	controls.append(toggle, close);
	heading.append(identity, controls);

	const log = element('div', 'pp-log');
	log.setAttribute('role', 'log');
	log.setAttribute('aria-live', 'polite');
	const welcome = element('div', 'pp-welcome');
	const mark = element('span', 'pp-mark');
	mark.append(icon('spark', doc));
	const hint = element('p', '', muted);
	const quick = element('div', 'pp-quick');
	welcome.append(mark, hint, quick);

	const footer = element('footer', 'pp-footer');
	const strip = element('div', 'pp-strip');
	const prompts = chipKeys.map((key) =>
		button('pp-chip', () => void sidechat.ask(t(key === 'chipSteer' ? 'chipSteerPrompt' : key)), ui.chip),
	);
	const refresh = button('', () => void sidechat.refresh(true), ui.btn);
	const status = element('small', 'pp-status', muted);
	status.setAttribute('role', 'status');
	const offline = element('small', 'pp-offline', ui.error);
	offline.setAttribute('role', 'alert');
	const tools = element('small', 'pp-tools', ui.badge);
	tools.hidden = true;
	const copyError = element('small', 'pp-copy-error', ui.error);
	copyError.setAttribute('role', 'alert');
	const actions = element('div', '', ui.flow);
	const recoveryBox = element('div', 'pp-side-recovery');
	const banner = element('div', 'pp-switch-notice');
	const notice = element('span');
	notice.setAttribute('role', 'status');
	const dismissNotice = button('pp-icon', () => sidechat.clearSwitchNotice());
	dismissNotice.append(icon('close', doc));
	banner.append(notice, dismissNotice);

	let copyState = '',
		copyTimer,
		copyGeneration = 0,
		lastText = '';
	async function copyText() {
		const generation = ++copyGeneration;
		clearTimeout(copyTimer);
		try {
			await doc.defaultView.navigator.clipboard.writeText(lastText);
			if (generation !== copyGeneration) return;
			copyState = 'copiedInstruction';
			copyTimer = setTimeout(() => {
				copyState = '';
				updateCopy();
			}, 2000);
		} catch {
			if (generation !== copyGeneration) return;
			copyState = 'copyFailed';
		}
		updateCopy();
	}
	const copy = button('', () => void copyText(), ui.btn);
	const insert = button(
		'pp-insert',
		() => {
			if (sidechat.getSnapshot().target === boundSessionId && activeSession() === boundSessionId && fillComposer(lastText, { append: true, expectedSessionId: boundSessionId })) void sidechat.close();
			else void copyText();
		},
		ui.btnPrimary,
	);
	let handingOff = false;
	const handoff = button('', async () => {
		if (handingOff || activeSession() !== boundSessionId || sidechat.getSnapshot().target !== boundSessionId) return;
		const { messages, tools } = sidechat.getSnapshot();
		const brief = sideHandoffBrief(t, sessionRow?.(boundSessionId)?.title || contextBar.textContent, boundSessionId, messages, tools, lastText);
		handingOff = true; updateCopy();
		try {
			const result = await dot.handoff(boundSessionId);
			if (!result.accepted) {
				copyState = result.reason === 'workspace-mismatch' ? 'handoffWorkspace' : 'handoffUnavailable';
				return;
			}
			if (fillComposer(brief, { append: true, expectedSessionId: result.dotSessionId })) return;
			await doc.defaultView.navigator.clipboard.writeText(brief); copyState = 'copiedInstruction';
		} catch { copyState = 'handoffUnavailable'; }
		finally { handingOff = false; updateCopy(); }
	}, ui.btn);
	actions.append(insert, handoff, copy, copyError);
	function updateCopy() {
		const copied = copyState === 'copiedInstruction';
		copy.disabled = sidechat.getSnapshot().busy;
		insert.disabled = copy.disabled;
		insert.textContent = t('insertComposer');
		handoff.textContent = t('handoffDot'); handoff.disabled = copy.disabled || handingOff;
		copy.textContent = t(copied ? copyState : 'copyInstruction');
		copy.style.color = copied ? ui.success.color : '';
		copyError.textContent = ['copyFailed', 'handoffWorkspace', 'handoffUnavailable'].includes(copyState) ? t(copyState) : '';
	}
	function resetCopy() {
		copyGeneration++;
		clearTimeout(copyTimer);
		copyState = '';
	}

	const form = element('form', 'pp-composer');
	const input = element('textarea');
	input.rows = 1;
	input.maxLength = 16000;
	const composerBar = element('div', 'pp-composer-bar');
	const modelSelect = element('select', 'pp-ghost-select pp-model-pill');
	const follow = element('option');
	follow.value = '';
	modelSelect.append(follow);
	modelSelect.addEventListener('change', () => void sidechat.selectModel(modelSelect.value));
	const keyboardHint = element('small', '', muted);
	const send = element('button', 'pp-send', ui.btnPrimary);
	const sendIcon = icon('up', doc);
	const stopIcon = icon('stop', doc);
	send.append(sendIcon);
	send.type = 'submit';
	send.addEventListener('click', (event) => {
		if (!sidechat.getSnapshot().canStop) return;
		event.preventDefault();
		void sidechat.stopTurn();
	});
	composerBar.append(modelSelect, keyboardHint, send);
	form.append(input, composerBar);
	form.addEventListener('submit', (event) => {
		event.preventDefault();
		const state = sidechat.getSnapshot();
		if (send.disabled || state.busy || state.sending || !input.value.trim()) return;
		const prompt = input.value;
		if (activeSession() !== boundSessionId) return;
		void sidechat.ask(prompt);
	});
	input.addEventListener('keydown', (event) => {
		if (
			event.key !== 'Enter' ||
			event.shiftKey ||
			event.isComposing ||
			event.keyCode === 229 ||
			input.disabled || sidechat.getSnapshot().busy
		)
			return;
		event.preventDefault();
		form.requestSubmit();
	});
	input.addEventListener('input', () => { sidechat.setDraft(input.value); resizeInput(); });
	function resizeInput() {
		input.style.height = 'auto';
		const style = doc.defaultView.getComputedStyle(input);
		const height =
			parseFloat(style.lineHeight) * 5 + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
		input.style.height = Math.min(input.scrollHeight, height) + 'px';
		updateSend();
	}
	function updateSend() {
		const state = sidechat.getSnapshot();
		send.disabled = !state.canStop && (state.sending || state.busy || state.phase !== 'ready' || !state.target || !input.value.trim());
	}
	footer.append(strip, status, offline, recoveryBox, form);
	drawer.append(heading, contextBar, gauge, tools, banner, log, footer);
	drawer.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
			event.preventDefault();
			event.stopPropagation();
			void sidechat.close();
		}
	});

	let previousMessages, previousModels, previousPhase, previousTarget, opener, statusOff;
	function render() {
		const snapshot = source.getSnapshot(), value = snapshot.value;
		if (snapshot.phase === 'ready') sidechat.authorize(value?.capabilities?.sideChat === true ? JSON.stringify([value.sideChatAuth?.mode ?? 'owner', value.sideChatAuth?.domain ?? 'legacy-host']) : null);
		const active = activeSession() === boundSessionId && sidechat.getSnapshot().target === boundSessionId;
		const state = sidechat.getSnapshot();
		const eligible = value?.capabilities?.sideChat === true && value.sessions?.some(row => row.id === boundSessionId);
		const open = active && state.open && eligible;
		if (open && !statusOff) {
			statusOff = noSubscription();
			statusOff = source.subscribe(render);
		} else if (!open && statusOff) {
			statusOff();
			statusOff = undefined;
		}
		launch.replaceChildren(icon('panel', doc), t('sideChatTitle'));
		launch.title = t('sideChatTitle') + ' · Alt+/';
		launch.hidden = !active || open || !eligible;
		launch.setAttribute('aria-label', t('sideChatTitle'));
		const focus = open && drawer.hidden;
		const restore = !open && !state.open && drawer.contains(doc.activeElement);
		const closing = !open && !drawer.hidden;
		drawer.hidden = !open;
		layout.update(active && (open || !launch.hidden));
		if (launch.classList.contains('pp-edge')) { const tip = makeElement(doc, 'span', t('sideEdgeHint')); tip.className = 'pp-edge-tip'; launch.title = t('sideEdgeHint'); launch.replaceChildren(icon('chevronLeft', doc), tip); }
		if (!open) {
			if (closing) {
				if (restore) (opener?.isConnected && opener !== doc.body ? opener : launch).focus();
				setGauge(false);
				resetCopy();
			}
			return;
		}
		if (focus) opener = doc.activeElement;
		drawer.setAttribute('aria-label', t('sideChatTitle'));
		title.textContent = t('sideChatTitle');
		badge.textContent = t('readonlyBadge');
		compatBadge.textContent = t('legacyCompatBadge');
		compatBadge.hidden = value?.sideChatAuth?.mode !== 'legacy-local-opt-in';
		close.setAttribute('aria-label', t('close'));
		dismissNotice.setAttribute('aria-label', t('close') + ' · ' + t('sideModel'));
		banner.hidden = !state.switchNotice;
		if (!banner.hidden)
			notice.textContent = t('modelSwitched').replace(
				'{model}',
				state.switchNotice === true ? t('followMain') : state.switchNotice,
			);
		const main = state.sessions.find(row => row.id === state.target);
		contextBar.textContent = sessionRow?.(boundSessionId)?.title || main?.title || (main ? sessionLabel(main) : boundSessionId);
		contextBar.title = contextBar.textContent;
		modelSelect.setAttribute('aria-label', t('sideModel'));
		if (previousModels !== state.models) {
			previousModels = state.models;
			modelSelect.replaceChildren(
				follow,
				...state.models.map((group) => {
					const options = element('optgroup');
					options.label = group.name;
					for (const model of group.models) {
						const option = makeElement(doc, 'option', model.name);
						option.value = JSON.stringify([group.id, model.id]);
						options.append(option);
					}
					return options;
				}),
			);
		}
		follow.textContent = t('followMain') + (main?.route?.model ? ' (' + main.route.model + ')' : '');
		modelSelect.value = state.modelKey;
		modelSelect.disabled = state.sending || state.phase !== 'ready' || !state.target;
		const context = main?.context;
		toggle.textContent = Number.isFinite(context?.ratio) ? Math.round(100 * context.ratio) + '%' : '—';
		toggle.setAttribute('aria-label', t('contextBudget') + ' · ' + toggle.textContent);
		if (!gauge.hidden) updateGauge(context, t);
		prompts.forEach((chip, index) => {
			const key = chipKeys[index];
			chip.textContent = t(key);
			chip.toggleAttribute(
				'data-recent-error',
				!!main?.hasRecentError && ['chipError', 'chipSteer'].includes(key),
			);
			chip.disabled = state.sending || state.busy || state.phase !== 'ready' || !state.target;
		});
		refresh.textContent = t('refresh');
		refresh.disabled = state.phase === 'loading';
		status.toggleAttribute('data-busy', state.sending || state.busy);
		status.textContent = state.sending
			? t('sideSending')
			: state.busy
				? t('answering')
			: state.phase === 'loading'
				? t('loading')
				: state.phase === 'ready' && !state.target
					? t('noMainSession')
					: '';
		const failed = state.phase === 'offline';
		if (failed) offline.replaceChildren(t('sideUnavailable') + ' ', refresh);
		else offline.textContent = state.notice ? t(({ expired: 'sideExpired', reset: 'sideReset', uncertain: 'sideUncertain', stopped: 'stopped', changed: 'sideChanged' })[state.notice] || 'sideUnavailable') : '';

		if (input.value !== state.draft) { input.value = state.draft; resizeInput(); }
		recoveryBox.replaceChildren(...(state.recovery ?? []).map((item, index) => {
			const row = element('div', 'pp-side-recovery-row');
			const label = makeElement(doc, 'small', t('sideRecovery'), muted);
			const text = makeElement(doc, 'p', item.text);
			const restore = button('', () => { if (activeSession() === boundSessionId) sidechat.restoreQuestion(index); }, ui.btn);
			restore.textContent = t('insertComposer');
			const dismiss = button('', () => { if (activeSession() === boundSessionId) sidechat.dismissQuestion(index); }, ui.btn);
			dismiss.textContent = t('close'); row.append(label, text, restore, dismiss); return row;
		}));
		if (previousTarget !== state.target) resetCopy();
		previousTarget = state.target;
		const latest = state.messages.slice(state.archive?.length ?? 0).findLast((message) => message.role === 'assistant' && message.text);
		const answer = latest?.text ?? '';
		if (lastText !== answer) resetCopy();
		lastText = answer;
		if (previousMessages !== state.messages || previousPhase !== state.phase) {
			previousMessages = state.messages;
			previousPhase = state.phase;
			const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
			const empty = state.phase === 'ready' && state.target && !state.messages.length;
			strip.hidden = !state.messages.length;
			if (empty) {
				hint.textContent = t('sideEmptyHint');
				quick.replaceChildren(...prompts.slice(0, 4));
				log.replaceChildren(welcome);
			} else {
				strip.replaceChildren(...prompts);
				log.replaceChildren(
					...state.messages.flatMap((message, index) => {
						const { role, text } = message;
						if (role === 'user') {
							const user = element('div', 'pp-user');
							user.textContent = text;
							return index === (state.archive?.length ?? 0) && index > 0 ? [makeElement(doc, 'small', t('sidePrevious'), muted), user] : [user];
						}
						const bubble = element('div', 'pp-advisor', role === 'error' ? ui.bubbleError : undefined);
						const content = element('div', 'pp-md');
						content.append(renderMarkdown(doc, text));
						bubble.append(content);
						if (message.stopped) bubble.append(makeElement(doc, 'small', t('stopped'), muted));
						if (message === latest) bubble.append(actions);
						return index === (state.archive?.length ?? 0) && index > 0 ? [makeElement(doc, 'small', t('sidePrevious'), muted), bubble] : [bubble];
					}),
				);
			}
			if (atBottom) log.scrollTop = log.scrollHeight;
		}
		updateCopy();
		const counts = new Set(state.tools.slice(-3).map(({ tool }) => tool));
		const progress = state.tools
			.slice(-3)
			.map(({ tool, state }) => tool + ': ' + state)
			.join(' · ');
		tools.hidden = !counts.size;
		tools.title = progress;
		tools.replaceChildren(
			...(counts.size ? [icon('spark', doc), t('sideTools') + ' · ' + [...counts].join(', ')] : []),
		);
		input.placeholder = t('sidePlaceholder');
		input.setAttribute('aria-label', t('sidePlaceholder'));
		input.disabled = state.sending || state.phase !== 'ready' || !state.target;
		keyboardHint.textContent = t('sideNewline');
		send.setAttribute('aria-label', t(state.sending ? 'sideSending' : state.busy ? 'stop' : 'send'));
		send.type = state.sending || state.busy ? 'button' : 'submit';
		send.toggleAttribute('data-stopping', !state.sending && state.busy);
		const glyph = !state.sending && state.busy ? stopIcon : sendIcon;
		if (send.firstChild !== glyph) send.replaceChildren(glyph);
		resizeInput();
		if (focus && !state.busy && !doc.activeElement?.closest('[data-composer-card]')) drawer.focus();
	}
	toggle.addEventListener('click', render);
	const off = sidechat.subscribe(render);
	const offStatus = source.watch(render);
	const offLocale = locale.subscribe?.(() => {
		previousMessages = undefined;
		render();
	});
	render();
	return () => {
		off();
		statusOff?.();
		offStatus?.();
		offLocale?.();
		resetCopy();
		layout.dispose();
		launch.remove(); drawer.remove(); collapse.remove(); resize.remove();
	};
}

function SideChatDrawer({ drawerProps, scopedSessionId }) {
	const ref = useRef(null);
	const activeId = useSyncExternalStore(drawerProps.activeSubscribe, drawerProps.activeSession);
	const dotId = useSyncExternalStore(drawerProps.dot.subscribe, drawerProps.dot.getSnapshot);
	const internal = typeof scopedSessionId === 'string' && scopedSessionId.startsWith('sidechat:');
	const eligible = Boolean(!internal && scopedSessionId && scopedSessionId === activeId && dotId !== undefined && scopedSessionId !== dotId);
	useEffect(() => {
		if (!eligible || !ref.current) return;
		const { sidechat } = drawerProps;
		sidechat.bind(scopedSessionId, drawerProps.sessionRow(scopedSessionId));
		const unmount = mountSideChat(ref.current, drawerProps, scopedSessionId);
		return () => { unmount(); if (sidechat.getSnapshot().target === scopedSessionId) sidechat.bind(''); };
	}, [drawerProps, eligible, scopedSessionId]);
	return internal && scopedSessionId === activeId ? jsx('span', { children: drawerProps.t('sideInternal') }) : eligible ? jsx('div', { ref }) : null;
}

function PresetList({ rows, t }) {
	return jsx('dl', {
		style: ui.presetGrid,
		children: rows.map(([id, permission]) =>
			jsxs(
				'div',
				{
					style: { ...ui.row, padding: '6px 8px', borderRadius: 7, border: cardStyle.border },
					children: [
						jsxs('dt', { children: [jsx('code', { children: id }), ' · ', t(id)] }),
						jsx('dd', { style: ui.flush, children: jsx('code', { style: ui.badge, children: permission }) }),
					],
				},
				id,
			),
		),
	});
}

const noSubscription = () => () => {};
const emptySnapshot = () => undefined;
function usePowerpackForm(propForm, sharedForm) {
	const form = propForm ? undefined : sharedForm;
	const [subscribe, getSnapshot] = useMemo(
		() => (form ? [form.subscribe.bind(form), form.getSnapshot.bind(form)] : [noSubscription, emptySnapshot]),
		[form],
	);
	const state = useSyncExternalStore(subscribe, getSnapshot);
	return propForm ?? (form && { state, mutate: (ops) => form.mutate(ops) });
}

function Powerpack({ view, form: propForm, t, status, drawerProps, sharedForm, close, surface }) {
	const form = usePowerpackForm(propForm, view === 'summary' ? undefined : sharedForm);
	const snapshot = useSyncExternalStore(status.subscribe, status.getSnapshot);
	if (view === 'summary') return jsx(Health, { snapshot, t });
	const value = snapshot.value;
	const launcher = null;
	const diagnostics = [
		jsx(SearchCard, { search: value?.search, t }, 'search'),
		jsx(SwarmPanel, { sessions: value?.sessions, t }, 'swarm'),
		jsxs(
			'section',
			{
				style: { ...cardStyle, ...ui.inset },
				children: [
					jsx('h4', { style: ui.title, children: t('permission') }),
					jsx(PresetList, { rows: [['pp-chat', 'read-only'], ...primaryPresets], t }),
					jsxs('details', {
						children: [
							jsx('summary', { style: ui.summary, children: t('morePresets') }),
							jsx('div', { style: ui.inset, children: jsx(PresetList, { rows: specializedPresets, t }) }),
						],
					}),
				],
			},
			'presets',
		),
		jsx(Audit, { policy: value?.policyAudit, native: value?.audit, t }, 'audit'),
	];
	return jsxs('div', {
		style: ui.stack,
		children: [
			jsx(Settings, { form, t, launcher, sideChatAuth: value?.sideChatAuth, onMutate: () => status.nudge() }),
			surface === 'item'
				? diagnostics
				: jsxs('details', {
						className: 'pp-disclosure',
						children: [
							jsx('summary', { style: ui.summary, children: t('diagnostics') }),
							jsx('div', { style: ui.stack, children: diagnostics }),
						],
					}),
		],
	});
}

const dotPanelId = 'powerpack-dot';
const validDotId = (id) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
const selectablePresets = new Set(['pp-chat', ...[...primaryPresets, ...specializedPresets].map(([id]) => id)]);
const readonlyPresets = new Set(['pp-chat', 'pp-review', 'pp-architect', 'pp-swarm-scout']);

function usePopoverDismiss(open, container, trigger, setOpen) {
	useEffect(() => {
		if (!open || !container.current) return;
		const doc = container.current.ownerDocument;
		function dismissOutside(event) {
			if (!event.composedPath().includes(container.current)) setOpen(false, 'outside');
		}
		function dismissWithEscape(event) {
			if (event.key !== 'Escape' || event.isComposing) return;
			event.preventDefault();
			setOpen(false, 'escape');
			trigger.current?.focus();
		}
		doc.addEventListener('pointerdown', dismissOutside, true);
		doc.addEventListener('keydown', dismissWithEscape);
		return () => {
			doc.removeEventListener('pointerdown', dismissOutside, true);
			doc.removeEventListener('keydown', dismissWithEscape);
		};
	}, [open, container, trigger, setOpen]);
}

function createModeActions(ctx) {
	const selected = new Map();
	const key = 'powerpack.lastMode';
	const presets = () => ctx.get('remote')?.agentPresets;
	function current(id) {
		if (selected.has(id)) return selected.get(id);
		const projected = ctx.get('sessions')?.list?.getSnapshot?.()?.byId?.[id]?.projectionValues?.agentPreset;
		if (selectablePresets.has(projected)) return projected;
	}
	function savedMode() {
		try {
			const choice = globalThis.localStorage?.getItem(key);
			if (selectablePresets.has(choice)) return choice;
		} catch {}
		return 'pp-chat';
	}
	async function select(id, preset) {
		const api = presets();
		const result = api?.select
			? await api.select(id, preset)
			: await ctx
					.get('connection')
					?.rpc?.call('/api', 'agentPresets/select', { args: { agentId: id, agentPreset: preset } });
		if (!result?.ok) throw new Error('Could not apply session preset');
		selected.set(id, preset);
		if (selected.size > 64) selected.delete(selected.keys().next().value);
	}
	function remember(preset) {
		try {
			globalThis.localStorage?.setItem(key, preset);
		} catch {}
	}
	return { current, savedMode, select, remember };
}

function createDotNavigation(ctx) {
	let id;
	let style;
	let opening;
	const listeners = new Set();
	function publish(idValue) {
		if ((idValue !== null && !validDotId(idValue)) || id === idValue) return;
		id = idValue;
		if (id && typeof document !== 'undefined' && document.head) {
			style ??= document.createElement('style');
			style.textContent = `[data-row-key="session:${id}"] { display: none !important; }`;
			if (!style.isConnected) document.head.append(style);
		} else style?.remove();
		for (const notify of listeners) notify();
	}
	async function request(request, signal) {
		const rpc = ctx.get('connection')?.rpc;
		const result = await rpc?.call('/api', NAMESPACE + '/dotSession', { args: { request } }, signal);
		if (!result?.ok) throw new Error('Dot unavailable');
		return result.value;
	}
	return {
		getSnapshot: () => id,
		subscribe(notify) {
			listeners.add(notify);
			return () => listeners.delete(notify);
		},
		async binding(signal) {
			let value;
			try {
				value = await request({ action: 'binding' }, signal);
			} catch {}
			if (!signal.aborted && id === undefined) publish(value?.dotSessionId ?? null);
		},
		async open(sessionId) {
			opening ??= (async () => {
				const rows = ctx.get('sessions')?.list.getSnapshot().byId ?? {};
				sessionId ??= Object.values(rows).find((row) => row.retainedBy?.mainView)?.id;
				const value = await request(sessionId ? { sessionId } : {});
				if (!validDotId(value?.dotSessionId)) throw new Error('Invalid Dot session');
				publish(value.dotSessionId);
				const workspace = ctx.get('uiWorkspace');
				if (typeof workspace?.openSession !== 'function') throw new Error('Dot navigation unavailable');
				await workspace.openSession(value.dotSessionId);
				return value.dotSessionId;
			})().finally(() => {
				opening = undefined;
			});
			return opening;
		},
		async handoff(sessionId) {
			const response = await request({ action: 'handoff', sessionId });
			if (activeMainId(ctx) !== sessionId) return { reason: 'source-unavailable' };
			if (!response?.accepted) return response ?? { reason: 'source-unavailable' };
			if (!validDotId(response.dotSessionId)) throw new Error('Invalid Dot session');
			publish(response.dotSessionId);
			await ctx.get('uiWorkspace').openSession(response.dotSessionId);
			return response;
		},
		async stopTurn(sessionId, turn, instanceId) { return request({ action: 'stopTurn', sessionId, turn, instanceId }); },
		sendFenced: (sessionId, fields, current) => id === sessionId && current()
			? request({ action: 'sendFenced', sessionId, ...fields }, AbortSignal.timeout(8000))
			: { accepted: false, reason: 'binding-changed' },
		deliveryStatus: (sessionId, requestId) => request({ action: 'deliveryStatus', sessionId, requestId }, AbortSignal.timeout(4000)),
		async queueAction(sessionId, action, fields) { return request({ ...fields, sessionId, action }); },
		async cancelWorkers(sessionId, agentIds) { return request({ action: 'cancelWorkers', sessionId, agentIds }); },
		async memory(signal) {
			return (await request({ action: 'memory' }, signal)).memory;
		},
		async updateMemory(text, signal) {
			return (await request({ action: 'updateMemory', text }, signal)).memory;
		},
		dispose() {
			style?.remove();
			listeners.clear();
		},
	};
}

function BlankModes({ sessionId, sessionOpen, modes, dot, status, t, fillComposer }) {
	const snapshot = useSyncExternalStore(status.watch, status.getSnapshot);
	const [preset, setPreset] = useState(() => modes.current(sessionId));
	const [lastWorkPreset, setLastWorkPreset] = useState(() =>
		preset && preset !== 'pp-chat' ? preset : 'pp-build',
	);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState('');
	const active = useRef(false);
	const initial = useRef(false);
	const dock = useRef(null);
	useEffect(() => {
		const locked = pending || (!preset && !error);
		if (!locked) return;
		const card = dock.current?.parentElement?.querySelector('[data-composer-card]');
		if (!card || card.inert) return;
		card.inert = true;
		return () => {
			card.inert = false;
		};
	}, [preset, pending, error]);
	function applyMode(choice) {
		setPreset(choice);
		if (choice !== 'pp-chat') setLastWorkPreset(choice);
	}
	async function choose(choice, remember = false) {
		if (active.current) return;
		active.current = true;
		setPending(true);
		setError('');
		try {
			if (choice !== modes.current(sessionId)) await modes.select(sessionId, choice);
			if (remember) modes.remember(choice);
			applyMode(choice);
		} catch {
			setError('modeSelectFailed');
		} finally {
			active.current = false;
			setPending(false);
		}
	}
	useEffect(() => {
		if (initial.current || preset || !sessionOpen || snapshot.phase === 'loading') return;
		initial.current = true;
		const current = modes.current(sessionId);
		if (current) {
			applyMode(current);
			return;
		}
		const preferred = snapshot.value?.defaultNewSessionMode;
		void choose(preferred === 'remember' ? modes.savedMode() : preferred === 'work' ? 'pp-build' : 'pp-chat');
	}, [snapshot, preset, sessionOpen]);

	const work = Boolean(preset && preset !== 'pp-chat');
	const workPreset = work ? preset : lastWorkPreset;
	const suggestions = work
		? ['workPromptPlan', 'workPromptTest', 'workPromptRead']
		: ['chatPromptRead', 'chatPromptCompare', 'chatPromptOptions'];
	const [menu, setMenu] = useState(false);
	const menuContainer = useRef(null);
	const menuTrigger = useRef(null);
	usePopoverDismiss(menu, menuContainer, menuTrigger, setMenu);
	const picks = (rows) =>
		rows.map(([id]) =>
			jsxs(
				'button',
				{
					type: 'button',
					className: 'pp-mode-option',
					disabled: pending,
					'aria-pressed': preset === id,
					onClick: () => {
						setMenu(false);
						void choose(id, true);
					},
					children: [
						jsxs('span', { children: [t(id), jsx('small', { children: t('use.' + id) })] }),
						jsxs('span', {
							className: 'pp-option-meta',
							children: [
								jsx('code', { children: id }),
								readonlyPresets.has(id) &&
									jsx('small', { className: 'pp-readonly', children: t('readonlyBadge') }),
							],
						}),
					],
				},
				id,
			),
		);
	return jsxs('div', {
		className: 'pp-mode-dock',
		ref: dock,
		'aria-label': t('sessionMode'),
		children: [
			jsx('div', {
				className: 'pp-suggestions',
				children: suggestions.map((key) =>
					jsx(
						'button',
						{
							type: 'button',
							className: 'pp-pill',
							disabled: pending || !preset,
							onClick: () => setError(fillComposer(t(key)) ? '' : 'modePromptFailed'),
							children: t(key),
						},
						key,
					),
				),
			}),
			jsxs('div', {
				className: 'pp-mode-segment',
				ref: menuContainer,
				children: [
					jsxs('button', {
						type: 'button',
						disabled: pending,
						'aria-pressed': preset === 'pp-chat',
						onClick: () => {
							setMenu(false);
							void choose('pp-chat', true);
						},
						children: [icon('chat'), t('chatMode')],
					}),
					jsxs('button', {
						type: 'button',
						disabled: pending,
						'aria-pressed': work,
						onClick: () => void choose(workPreset, true),
						children: [icon('work'), t('workMode')],
					}),
					jsxs('button', {
						type: 'button',
						ref: menuTrigger,
						disabled: pending,
						'aria-expanded': menu,
						'aria-label': t('workMenu'),
						onClick: () => setMenu(!menu),
						children: [t(workPreset), icon('down')],
					}),
					menu &&
						jsxs('div', {
							className: 'pp-mode-popover',
							children: [
								jsx('h4', { style: ui.title, children: t('commonWork') }),
								...picks(primaryPresets),
								jsxs('details', {
									children: [jsx('summary', { children: t('morePresets') }), ...picks(specializedPresets)],
								}),
							],
						}),
				],
			}),
			jsxs('button', {
				type: 'button',
				className: 'pp-dot-link',
				onClick: () => void dot.open(sessionId).catch(() => setError('dotUnavailable')),
				children: [icon('spark'), t('dotReturn'), icon('right')],
			}),
			error && jsx('small', { role: 'alert', style: ui.error, children: t(error) }),
		],
	});
}

// Dot uses the native SessionInput and native queue; no second message inbox.
function dotSubmissionMode(running, accelerated = false) {
	return running && !accelerated ? 'steer' : 'queue';
}
function dotQueueText(row) {
	// File receipts and reference chips cannot safely be recreated as plain text.
	if (!row || row.source?.kind !== 'user' || !Array.isArray(row.content) || row.content.length !== 1) return null;
	const part = row.content[0];
	if (part.type !== 'text' || typeof part.text !== 'string' || !part.text.trim() || /(?:^|\s)@|<\/?(?:session|file|reference)\b/i.test(part.text)) return null;
	return part.text;
}
function dotNativeContext(ctx, dot, id) {
	if (dot.getSnapshot() !== id || activeMainId(ctx) !== id) return null;
	try {
		const binding = ctx.get('sessions')?.binding(id);
		const editor = binding && ctx.get('conversation')?.input?.for(binding.ctx);
		const conversation = binding && ctx.get('uiConversation')?.binding?.(binding);
		if (!binding || binding.session?.sessionId !== id || typeof editor?.submit !== 'function') return null;
		return { binding, editor, conversation };
	} catch { return null; }
}
function dotOpenTurn(native) {
	try { return native?.conversation?.openTurn?.getSnapshot(); } catch { return undefined; }
}
function dotNativePrimary(card) {
	if (!card) return null;
	const rows = [...card.querySelectorAll('button[type="button"]')].filter(button =>
		[...button.classList].some(name => /(?:^|_)primary(?:_|$)/.test(name)) &&
		button.querySelector('svg[viewBox="0 0 16 16"]') && !button.closest('[data-pp-dot-control]'));
	return rows.length === 1 ? rows[0] : null;
}
function dotIsStop(button) { return Boolean(button?.querySelector('svg rect')); }
function dotCanRouteOrdinary(input, card) {
	if (!input || input.phase !== 'plain' || input.draft.trimStart().startsWith('/') ||
		card.querySelector('[aria-expanded="true"][aria-haspopup], [role="listbox"], [role="dialog"], [data-composer-composing]')) return false;
	return Boolean(input.draft.trim() || input.attachmentIds?.length);
}
function dotCanRoute(input, card) {
	return dotCanRouteOrdinary(input, card) && !input.occurrences?.length;
}
function dotDeliveryFence(status, id, turn) {
	const fence = status?.getSnapshot()?.value?.dotDelivery;
	if (fence?.sessionId !== id || typeof fence.instanceId !== 'string' || fence.fencedText !== true) return null;
	if (turn !== null && (!Number.isSafeInteger(turn) || (Number.isSafeInteger(fence.turn) && fence.turn > turn))) return null;
	return fence.turn === turn ? fence : { ...fence, turn };
}
// Ordinary text only: reuse the native request-id echo and native Agent
// inbox. Rich drafts stay in native SessionInput (Queue if the adapter
// cannot provide a fence at the end of attachment admission).
function startFencedDotSend({ native, fence, current, send, recover, confirm, register, lookup }) {
	const session = native.binding.session, editor = native.editor, input = editor.state.getSnapshot();
	if (!current() || input.phase !== 'plain' || input.attachmentIds?.length || input.occurrences?.length ||
		!input.draft.trim() || input.draft.length > 64000 || typeof session.beginSubmission !== 'function' || typeof editor.setDraft !== 'function') return false;
	const text = input.draft;
	let observed = false, receipt;
	try {
		receipt = session.beginSubmission({ mode: fence.turn === null ? 'queue' : 'steer', text, attachments: [], onRetire: result => {
			if (result?.reason === 'observed') { observed = true; if (receipt) confirm(receipt.requestId); }
		} });
		if (!receipt?.requestId || !current()) { receipt?.abandon?.(); return false; }
		editor.setDraft('');
		if (editor.state.getSnapshot().draft !== '') { receipt.abandon?.(); return false; }
	} catch { receipt?.abandon?.(); return false; }
	const requestId = receipt.requestId;
	const submittedAt = register?.(requestId);
	// Admission is detached for each independent native submission.
	void (async () => {
		try {
			const result = await send({ instanceId: fence.instanceId, turn: fence.turn, requestId, text, submittedAt });
			if (result?.accepted === true) {
				if ((result.mode === 'queue' && fence.turn !== null) || result.mode === 'existing') receipt.abandon?.();
				confirm(requestId); return;
			}
			if (result?.accepted !== false) throw new Error('Dot delivery not confirmed');
			if (!observed) { receipt.abandon?.(); recover(text, 'send-rejected', requestId); }
		} catch {
			if (observed) return;
			// Keep the native echo in place until the exact occurrence is found.
			recover(text, 'send-uncertain', requestId, receipt.abandon);
			if (await lookup?.(requestId) === 'queued' && fence.turn !== null) receipt.abandon?.();
		}
	})();
	return true;
}
// No replay after a transport failure. A withdrawn item is restored only
// after the native queue confirms removal of that exact occurrence.
async function withdrawDotQueue({ native, row, current, restore, recover, remove }) {
	const text = dotQueueText(row);
	if (text === null || !current()) return 'unavailable';
	const latest = native.editor.state.getSnapshot();
	if (latest.phase !== 'plain' || !latest.queue.some(item => item.id === row.id && dotQueueText(item) === text)) return 'stale';
	let result;
	try { result = await remove(row.id, text); }
	catch { recover(text, 'uncertain'); return 'uncertain'; }
	if (result?.accepted === false && result.reason === 'queue-changed') return 'stale';
	if (result?.accepted !== true || result.text !== text) {
		// An explicit not-found is not a successful withdrawal. Unknown
		// transport outcomes may still have removed the message.
		recover(text, 'uncertain'); return 'uncertain';
	}
	if (!current() || !restore(text)) { recover(text, 'confirmed'); return 'recovery'; }
	return 'restored';
}
function createDotRecoveryStore() {
	// Only drafts recovered from explicit Send or withdrawal. Never auto-submit,
	// never persist in localStorage, never act as a parallel send queue.
	const rows = new Map(), listeners = new Set();
	const empty = Object.freeze([]);
	let seq = 0;
	let submittedAt = 0;
	const order = new Map();
	const publish = () => { for (const listener of listeners) listener(); };
	return {
		get: id => rows.get(id) ?? empty,
		submittedAt: requestId => order.get(requestId),
		register(requestId) {
			submittedAt = Math.max(Date.now(), submittedAt + 1);
			order.set(requestId, submittedAt);
			return submittedAt;
		},
		subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
		add(id, text, status, requestId, dismiss) { rows.set(id, [...(rows.get(id) ?? []), { uid: ++seq, text, status, requestId, dismiss }]); publish(); },
		confirm(id, requestId) { const old = rows.get(id) ?? []; const next = old.filter(row => row.requestId !== requestId); if (next.length !== old.length) { rows.set(id, next); publish(); } },
		remove(id, entry) { rows.set(id, (rows.get(id) ?? []).filter(row => row !== entry)); entry.dismiss?.(); publish(); },
		clear() { rows.clear(); order.clear(); publish(); },
	};
}
async function reconcileDotSend(dot, recovery, id, requestId) {
	const pending = () => dot.getSnapshot() === id && recovery.get(id).some(entry => entry.requestId === requestId);
	for (const delay of [0, 400, 1000, 3000, 8000]) {
		if (delay) await new Promise(resolve => setTimeout(resolve, delay));
		if (!pending()) return;
		try {
			const { status } = await dot.deliveryStatus(id, requestId);
			if (['queued', 'steering', 'recorded'].includes(status)) {
				recovery.confirm(id, requestId);
				return status;
			}
		} catch {
			// The next read can recover from a disconnected lookup.
		}
	}
}
function dotPendingInputs(submissions, inbox, observed) {
	const local = new Map(submissions.filter(item => item.placement !== 'queued' && !observed.has(item.requestId))
		.map(item => [item.requestId, item]));
	const localIds = new Set(submissions.filter(item => item.placement !== 'queued').map(item => item.requestId));
	const steering = (inbox?.['next-step'] ?? []).filter(item => item.source?.kind === 'user');
	return [...steering.flatMap(item => {
		const id = item.source.rpcId;
		const echo = local.get(id);
		if (echo) { local.delete(id); return [echo]; }
		return localIds.has(id) ? [] : [item];
	}), ...local.values()];
}
function dotOrderedRows(rows, readOrder) {
	const orders = rows.map(readOrder);
	const ranked = rows.filter((_, index) => Number.isSafeInteger(orders[index]));
	const sorted = [...ranked].sort((a, b) => readOrder(a) - readOrder(b));
	if (sorted.every((row, index) => row === ranked[index])) return rows;
	let index = 0;
	return rows.map((row, slot) => Number.isSafeInteger(orders[slot]) ? sorted[index++] : row);
}
// Both supported host versions expose the native Chat node identity and the
// native submission/steering seats. Keep their components and actions intact
// and change only the visual positions occupied by Dot's fenced sends.
function bindDotBubbleOrder(native, id, recovery, doc) {
	const { session } = native.binding;
	const transcript = native.conversation?.target?.('chat');
	const inbox = session.projections?.faceOf?.('inbox');
	if (!transcript || !inbox) return;
	const changed = new Map();
	function reset() {
		for (const [row, previous] of changed) row.style.order = previous;
		changed.clear();
	}
	function update() {
		const column = doc.querySelector(`[data-conversation-session="${id}"] [data-chat-flow]`);
		const chat = transcript.getSnapshot();
		if (!column || !chat) { reset(); return; }
		const flow = column.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? column;
		const rows = [...flow.children];
		const orders = new Map();
		const observed = new Set();
		const awaiting = new Set(recovery.get(id).map(row => row.requestId).filter(Boolean));
		for (const key of chat.order) {
			const node = chat.nodes.get(key);
			const source = node?.data?.source;
			if (source?.kind !== 'user') continue;
			if (['user', 'steering'].includes(node.kind)) observed.add(source.rpcId);
			if (awaiting.delete(source.rpcId)) recovery.confirm(id, source.rpcId);
		}
		const echoes = rows.filter(row => row.matches('[data-submission-echo], [data-pending-steering]'));
		const pending = dotPendingInputs(session.getSnapshot().pendingSubmissions ?? [], inbox.getSnapshot(), observed);
		// Native Chat can place its first transcript echo before the open turn process.
		const opening = pending.findIndex(item => item.placement === 'transcript');
		if (opening > 0 && echoes[0]?.matches('[data-submission-echo]:not([data-pending-steering])'))
			pending.unshift(...pending.splice(opening, 1));
		const read = source => recovery.submittedAt(source?.rpcId) ?? source?.powerpackSubmittedAt;
		for (const row of rows) {
			const node = chat.nodes.get(row.dataset.chatNodeKey);
			if (node?.data?.source?.kind === 'user') orders.set(row, read(node.data.source));
		}
		// Native history may commit on a different React render from its echo.
		// Only associate seats once the native projection and DOM agree.
		if (echoes.length === pending.length && echoes.every((row, index) =>
			row.hasAttribute('data-submission-echo') === ('requestId' in pending[index]) &&
			row.hasAttribute('data-pending-steering') === (pending[index].placement !== 'transcript'))) {
			echoes.forEach((row, index) => {
				const item = pending[index];
				orders.set(row, 'requestId' in item ? recovery.submittedAt(item.requestId) : read(item.source));
			});
		}
		const sorted = dotOrderedRows(rows, row => orders.get(row));
		reset();
		if (sorted !== rows) sorted.forEach((row, index) => {
			changed.set(row, row.style.order);
			row.style.order = String(index + 1);
		});
	}
	const host = doc.querySelector(`[data-conversation-session="${id}"]`);
	if (!host) return;
	const observer = new MutationObserver(update);
	observer.observe(host, { subtree: true, childList: true });
	update();
	return () => { observer.disconnect(); reset(); };
}
function DotNativeSend({ ctx, dot, status, recovery, scopedSessionId, useSession, useInput, locked, t }) {
	const id = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (!id || scopedSessionId !== id) return null;
	return jsx(ActiveDotNativeSend, { ctx, dot, status, recovery, id, useSession, useInput, locked, t }, id);
}
function ActiveDotNativeSend({ ctx, dot, status, recovery, id, useSession, useInput, locked, t }) {
	const running = useSession(s => s.running);
	const input = useInput(s => s);
	const anchor = useRef(null), nativePrimary = useRef(null), clickThrough = useRef(false), routeRef = useRef(null);
	const [supported, setSupported] = useState(false);
	useEffect(() => { if (running) status.nudge?.(); }, [status, id, running]);
	useEffect(() => {
		const card = anchor.current?.closest('[data-composer-card]');
		const native = dotNativeContext(ctx, dot, id);
		if (!card || !native || typeof MutationObserver !== 'function') return;
		let composingUntil = 0;
		const cleanupPrimary = () => { nativePrimary.current?.removeAttribute('data-pp-dot-primary'); nativePrimary.current = null; };
		function refresh() {
			const primary = dotNativePrimary(card);
			if (primary !== nativePrimary.current) { cleanupPrimary(); nativePrimary.current = primary; }
			const verified = Boolean(primary && dotNativeContext(ctx, dot, id)?.binding === native.binding);
			if (verified) { if (!primary.hasAttribute('data-pp-dot-primary')) primary.setAttribute('data-pp-dot-primary', ''); }
			else cleanupPrimary();
			setSupported(verified);
		}
		function route(event, source, accelerated = false) {
			const n = dotNativeContext(ctx, dot, id);
			if (n?.binding !== native.binding || !dotCanRouteOrdinary(n.editor.state.getSnapshot(), card)) return false;
			const snap = n.editor.state.getSnapshot(), turn = dotOpenTurn(n);
			const busy = Boolean(n.binding.session.getSnapshot()?.running) && Number.isSafeInteger(turn);
			const fence = dotCanRoute(snap, card) && !snap.attachmentIds?.length
				? dotDeliveryFence(status, id, busy && !accelerated ? turn : null) : null;
			if (busy && !fence) status.nudge?.();
			event?.preventDefault?.(); event?.stopImmediatePropagation?.();
			if (fence && startFencedDotSend({ native: n, fence,
				current: () => dotNativeContext(ctx, dot, id)?.binding === n.binding,
				send: fields => dot.sendFenced(id, fields, () => dotNativeContext(ctx, dot, id)?.binding === n.binding),
				register: recovery.register,
				recover: (...fields) => { if (dot.getSnapshot() === id) recovery.add(id, ...fields); },
				lookup: requestId => reconcileDotSend(dot, recovery, id, requestId),
				confirm: requestId => recovery.confirm(id, requestId) })) return true;
			// No safe fence, or attachment/reference serialization: native Queue
			// performs the complete original admission, not a second send.
			n.editor.submit('queue', source); return true;
		}
		routeRef.current = route;
		function onClick(event) {
			if (event.defaultPrevented || !nativePrimary.current?.contains(event.target)) return;
			if (!clickThrough.current) return; // never intercept another control
			route(event, 'click');
		}
		function onKey(event) {
			if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 || Date.now() < composingUntil ||
				event.key !== 'Enter' || event.shiftKey || event.altKey || (event.ctrlKey && event.metaKey) ||
				!event.target?.closest?.('[contenteditable="true"], textarea')) return;
			route(event, 'enter', event.ctrlKey || event.metaKey);
		}
		function compositionEnd() { composingUntil = Date.now() + 20; }
		const observer = new MutationObserver(refresh);
		observer.observe(card, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'disabled', 'aria-label'] });
		card.addEventListener('click', onClick, true); card.addEventListener('keydown', onKey, true);
		card.addEventListener('compositionend', compositionEnd, true); refresh();
		return () => { routeRef.current = null; observer.disconnect(); cleanupPrimary(); card.removeEventListener('click', onClick, true);
			card.removeEventListener('keydown', onKey, true); card.removeEventListener('compositionend', compositionEnd, true); };
	}, [ctx, dot, status, recovery, id]);
	const hasPayload = Boolean(input?.draft?.trim() || input?.attachmentIds?.length);
	return jsx('span', { ref: anchor, 'data-pp-dot-control': '', children: supported && jsx('button', {
		type: 'button', className: 'pp-dot-send', 'aria-label': t('send'),
		disabled: locked || !input || !hasPayload || ['submitting', 'adjudicating'].includes(input.phase),
		onMouseDown: event => event.preventDefault(),
		onClick: event => {
			if (routeRef.current?.(event, 'click')) return;
			const n = dotNativeContext(ctx, dot, id), button = nativePrimary.current;
			if (!n || !button || button.disabled || dotIsStop(button)) return;
			clickThrough.current = true; try { button.click(); } finally { clickThrough.current = false; }
		}, children: icon('up'),
	}) });
}
function DotTurnDock({ ctx, dot, status, recovery, scopedSessionId, useSession, useInput, inputActions, t }) {
	const id = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (!id || scopedSessionId !== id) return null;
	return jsx(ActiveDotTurnDock, { ctx, dot, status, recovery, id, useSession, useInput, inputActions, t }, id);
}
function ActiveDotTurnDock({ ctx, dot, status, recovery, id, useSession, useInput, inputActions, t }) {
	const running = useSession(s => s.running), input = useInput(s => s);
	const entries = useSyncExternalStore(recovery.subscribe, () => recovery.get(id));
	const serverSnapshot = useSyncExternalStore(status.subscribe, status.getSnapshot);
	const delivery = serverSnapshot.value?.dotDelivery;
	const instanceId = delivery?.sessionId === id ? delivery.instanceId : null;
	const nativeSession = useSession(s => s);
	const anchor = useRef(null), busy = useRef(false);
	const [pending, setPending] = useState(false), [error, setError] = useState('');
	const native = dotNativeContext(ctx, dot, id);
	const binding = native?.binding;
	useLayoutEffect(() => {
		if (native && anchor.current) return bindDotBubbleOrder(native, id, recovery, anchor.current.ownerDocument);
	}, [binding, id, recovery]);
	const turnSource = native?.conversation?.openTurn;
	const turn = useSyncExternalStore(turnSource ? listener => turnSource.subscribe(listener) : noSubscription,
		turnSource ? () => turnSource.getSnapshot() : emptySnapshot);
	useEffect(() => { if (!instanceId || running || Number.isSafeInteger(turn)) status.nudge?.(); }, [status, id, instanceId, running, turn]);
	const last = (input?.queue ?? []).filter(row => row.source?.kind === 'user').at(-1);
	function restore(text, n = dotNativeContext(ctx, dot, id)) {
		if (!n || dotNativeContext(ctx, dot, id)?.binding !== n.binding) return false;
		const state = n.editor.state.getSnapshot();
		if (state.phase !== 'plain') return false;
		const { draft, draftRev, occurrences = [] } = state;
		if (typeof inputActions?.insertText !== 'function') return false;
		const end = occurrences.reduce((length, occurrence) => length - occurrence.length + 1, draft.length);
		const ok = inputActions.insertText(draft && !draft.endsWith('\n') ? '\n' + text : text, { start: end, end, draftRev });
		if (ok && dotNativeContext(ctx, dot, id)?.binding === n.binding) n.editor.focus();
		return ok;
	}
	async function withdraw() {
		const n = dotNativeContext(ctx, dot, id);
		if (!n || busy.current || !instanceId) return;
		const row = (n.editor.state.getSnapshot().queue ?? []).filter(item => item.source?.kind === 'user').at(-1);
		if (dotQueueText(row) === null) return;
		busy.current = true; setPending(true); setError('');
		try {
			const outcome = await withdrawDotQueue({ native: n, row,
				current: () => dotNativeContext(ctx, dot, id)?.binding === n.binding,
				restore: text => restore(text, n),
				remove: (itemId, expectedText) => dot.queueAction(id, 'withdrawQueue', { itemId, expectedText, instanceId }),
				recover: (text, state) => { if (dot.getSnapshot() === id) recovery.add(id, text, state); } });
			if (outcome === 'stale') setError('dotQueueChanged');
		} finally { busy.current = false; setPending(false); }
	}
	useEffect(() => {
		const root = anchor.current?.ownerDocument;
		if (!root) return;
		function key(event) {
			if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 ||
				event.key !== 'ArrowUp' || !event.altKey || event.shiftKey || event.ctrlKey || event.metaKey ||
				!event.target?.closest?.('[data-composer-card] [contenteditable="true"], [data-composer-card] textarea') ||
				event.target.closest('[data-composer-composing]') || root.querySelector('[role="listbox"]:not([hidden])')) return;
			const n = dotNativeContext(ctx, dot, id), row = n?.editor.state.getSnapshot().queue?.filter(item => item.source?.kind === 'user').at(-1);
			if (!n || busy.current || !instanceId || dotQueueText(row) === null || n.editor.state.getSnapshot().phase !== 'plain') return;
			event.preventDefault(); event.stopImmediatePropagation(); void withdraw();
		}
		root.addEventListener('keydown', key, true);
		return () => root.removeEventListener('keydown', key, true);
	}, [ctx, dot, id, inputActions, instanceId]);
	async function stop() {
		if (!Number.isSafeInteger(turn) || busy.current || !instanceId) return;
		const n = dotNativeContext(ctx, dot, id);
		if (!n || dotOpenTurn(n) !== turn) return;
		busy.current = true; setPending(true); setError('');
		try { if (!(await dot.stopTurn(id, turn, instanceId))?.accepted) setError('dotTurnChanged'); }
		catch { setError('dotTurnChanged'); }
		finally { busy.current = false; setPending(false); }
	}
	async function promote() {
		const n = dotNativeContext(ctx, dot, id);
		if (!last || !n || !instanceId || !Number.isSafeInteger(turn) || dotOpenTurn(n) !== turn || busy.current) return;
		busy.current = true; setPending(true); setError('');
		try { if (!(await dot.queueAction(id, 'promoteQueue', { itemId: last.id, turn, instanceId }))?.accepted) setError('dotQueueChanged'); }
		catch { setError('dotQueueChanged'); }
		finally { busy.current = false; setPending(false); }
	}
	// Native projections are the only source of delivery state. Do not
	// claim that the model read a pending/acknowledged occurrence.
	const inbox = native?.binding?.session?.projections?.faceOf?.('inbox');
	const inboxState = useSyncExternalStore(inbox ? fn => inbox.subscribe(fn) : noSubscription,
		inbox ? () => inbox.getSnapshot() : emptySnapshot);
	const later = inboxState?.['next-turn'] ?? [];
	const received = [...later, ...(inboxState?.['next-step'] ?? [])].filter(m => m.source?.kind === 'user' && m.source.rpcId);
	const acceptedIds = new Set(received.map(m => m.source.rpcId));
	useEffect(() => { for (const requestId of acceptedIds) recovery.confirm(id, requestId); }, [inboxState, recovery, id]);
	const uncertainIds = new Set(entries.filter(entry => entry.status === 'send-uncertain').map(entry => entry.requestId));
	const deliveryRows = [
		...(nativeSession?.pendingSubmissions ?? []).filter(m => !acceptedIds.has(m.requestId)).map(m => ({
			id: m.requestId, text: m.text, label: uncertainIds.has(m.requestId) ? 'dotSendUncertain' : 'dotSending',
		})),
		...received.map(m => ({ id: m.source.rpcId, text: m.content.find(b => b.type === 'text')?.text,
			label: later.includes(m) ? 'dotQueued' : 'dotReceived', submittedAt: m.source.powerpackSubmittedAt })),
	];
	const orderedDelivery = dotOrderedRows(deliveryRows, row => recovery.submittedAt(row.id) ?? row.submittedAt);
	return jsxs('div', { ref: anchor, className: 'pp-dot-turn', children: [
		...orderedDelivery.map(row => jsx('small', { role: 'status', 'data-pp-request': row.id, title: row.text, children: t(row.label) }, row.id)),
		running && jsxs('div', { className: 'pp-dot-worker-line', children: [icon('pulse'), jsx('span', { role: 'status', children: t('dotWorking') }),
			jsx('button', { type: 'button', disabled: pending || !instanceId || !Number.isSafeInteger(turn), onClick: () => void stop(), children: t('stop') })] }),
		last && running && Number.isSafeInteger(turn) && jsx('button', { type: 'button', disabled: pending || !instanceId, onClick: () => void promote(), children: t('dotPromote') }),
		last && dotQueueText(last) !== null && jsx('button', { type: 'button', title: 'Alt+Up', disabled: pending || !instanceId || input.phase !== 'plain', onClick: () => void withdraw(), children: t('dotWithdraw') }),
		error && jsx('small', { role: 'alert', children: t(error) }),
		...entries.map(entry => jsxs('div', { className: 'pp-dot-recovery', children: [
			jsx('small', { children: t(({ uncertain: 'dotRecoveryUncertain', 'send-rejected': 'dotSendRejected', 'send-uncertain': 'dotSendUncertain' })[entry.status] || 'dotRecoveryReady') }),
			jsx('p', { children: entry.text }),
			jsx('button', { type: 'button', onClick: () => { if (restore(entry.text)) recovery.remove(id, entry); }, children: t('insertComposer') }),
			jsx('button', { type: 'button', onClick: () => recovery.remove(id, entry), children: t('close') }),
		] }, entry.uid ?? entry.requestId ?? entries.indexOf(entry))),
	] });
}
function DotWorkerDock({ session, dot, status, t }) {
	const dotId = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (!dotId || session?.sessionId !== dotId) return null;
	return jsx(ActiveDotWorkerDock, { dot, dotId, status, t }, dotId);
}
function ActiveDotWorkerDock({ dot, dotId, status, t }) {
	const snapshot = useSyncExternalStore(status.subscribe, status.getSnapshot);
	const [expanded, setExpanded] = useState(false), [pending, setPending] = useState(false), [feedback, setFeedback] = useState('');
	const row = snapshot.value?.sessions?.find(s => s.id === dotId);
	const workers = (row?.subagents ?? []).filter(w => ['running', 'cancelling'].includes(w.status)).map(w => {
		const lease = row?.swarm?.leases?.find(l => l.agentId === w.id);
		const task = row?.swarm?.tasks?.find(task => task.id === lease?.taskId);
		return { ...w, title: task?.description || w.role, stage: w.status === 'cancelling' ? t('workerCancelling') : t('workerExecuting') };
	});
	if (!workers.length && !feedback) return null;
	async function stop() {
		if (pending || !workers.length) return;
		setPending(true); setFeedback('');
		try {
			const result = await dot.cancelWorkers(dotId, workers.filter(w => w.status === 'running').map(w => w.id));
			setFeedback(result.every(r => r.status === 'cancellation-requested' || r.status === 'cancelled') ? 'workerCancelRequested' : 'workerCancelPartial');
			status.nudge();
		} catch { setFeedback('workerCancelPartial'); }
		finally { setPending(false); }
	}
	return jsxs('div', { className: 'pp-dot-worker', children: [
		workers.length > 0 && jsxs('div', { className: 'pp-dot-worker-line', children: [
			icon('pulse'), jsx('span', { role: 'status', children: t('workerRunning') + ': ' + workers.map(w => w.title).slice(0, 3).join(', ') + (workers.length > 3 ? ' +' + (workers.length - 3) : '') }),
			jsx('button', { type: 'button', 'aria-expanded': expanded, onClick: () => setExpanded(!expanded), children: t(expanded ? 'close' : 'workerView') }),
			jsx('button', { type: 'button', disabled: pending || workers.every(w => w.status === 'cancelling'), onClick: () => void stop(), children: t('workerAbort') }),
		] }),
		expanded && workers.length > 0 && jsx('div', { children: workers.map(w => jsxs('div', { children: [
			jsx('div', { children: `${w.title} · ${w.stage}` }),
			w.inputReceipts?.delivered > 0 && jsx('small', { children: t('workerReceipts') + ': ' + [w.inputReceipts.delivered, w.inputReceipts.committed, w.inputReceipts.pending].join(' / ') }),
		] }, w.id)) }),
		feedback && jsxs('small', { role: 'status', children: [t(feedback), ' ', jsx('button', { type: 'button', onClick: () => setFeedback(''), children: t('close') })] }),
	] });
}
function ModeDock({ session, modes, dot, status, t, fillComposer }) {
	const dotId = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (dotId === undefined || !session?.blank || session.sessionId === dotId) return null;
	const sessionOpen = session.openState === 'open' || session.openState === 'error';
	return jsx(
		BlankModes,
		{ sessionId: session.sessionId, sessionOpen, modes, dot, status, t, fillComposer },
		session.sessionId,
	);
}

function DotPanel({ dot, t }) {
	const [failed, setFailed] = useState(false);
	const [attempt, setAttempt] = useState(0);
	useEffect(() => {
		let active = true;
		void dot.open().catch(() => {
			if (active) setFailed(true);
		});
		return () => {
			active = false;
		};
	}, [dot, attempt]);
	if (!failed) return jsx('p', { role: 'status', children: t('dotOpening') });
	return jsxs('div', {
		children: [
			jsx('p', { role: 'alert', children: t('dotUnavailable') }),
			jsx('button', {
				type: 'button',
				className: 'pp-pill',
				onClick: () => {
					setFailed(false);
					setAttempt((value) => value + 1);
				},
				children: t('dotRetry'),
			}),
		],
	});
}

function Markdown({ text }) {
	const ref = useRef(null);
	useEffect(() => {
		const node = ref.current;
		node?.replaceChildren(renderMarkdown(node.ownerDocument, text));
	}, [text]);
	return jsx('div', { ref, className: 'pp-md' });
}

const visibilitySnapshot = () => document.visibilityState === 'visible';
function watchVisibility(listener) {
	document.addEventListener('visibilitychange', listener);
	return () => document.removeEventListener('visibilitychange', listener);
}
const taskVerdict = (task) =>
	task.verified
		? 'passed'
		: task.status === 'changes_requested'
			? task.status
			: task.status === 'completed'
				? 'unverified'
				: 'pending';

function SessionHud({ useSession, useSessions, scopedSessionId, status, t, fillComposer }) {
	const blank = useSession((session) => session?.blank);
	const preset = useSessions((sessions) => sessions.byId[scopedSessionId]?.projectionValues?.agentPreset);
	if (!scopedSessionId || blank !== false) return null;
	return jsx(ActiveHud, { scopedSessionId, preset, status, t, fillComposer }, scopedSessionId);
}

function ActiveHud({ scopedSessionId, preset, status, t, fillComposer }) {
	const visible = useSyncExternalStore(watchVisibility, visibilitySnapshot, () => false);
	const subscribe = useMemo(
		() => (listener) => status.subscribeHud(scopedSessionId, listener),
		[status, scopedSessionId],
	);
	const snapshot = useSyncExternalStore(visible ? subscribe : noSubscription, status.getSnapshot);
	const [panel, setPanel] = useState('');
	const [insertFeedback, setInsertFeedback] = useState('');
	const root = useRef(null);
	const trigger = useRef(null);
	usePopoverDismiss(Boolean(panel), root, trigger, () => setPanel(''));
	const value = snapshot.value;
	const session =
		value?.sessions?.find(({ id }) => id === scopedSessionId) ??
		(value?.hudSession?.id === scopedSessionId ? value.hudSession : null);
	const readonly = readonlyPresets.has(session?.preset ?? preset);
	const context = session?.context;
	const ratio = context?.ratio;
	const warn = context?.warnRatio ?? 0.75;
	const threshold = context?.triggerRatio ?? 0.82;
	const mode = value?.headerWatermarkHud ?? 'warn-only';
	const showWatermark = Number.isFinite(ratio) && mode !== 'off' && (mode === 'always' || ratio >= warn);
	const tasks = session?.swarm?.tasks ?? [];
	const running = session?.activeSubagents || tasks.filter(({ status }) => status === 'running').length;
	const pending = tasks.filter((task) => task.role === 'verifier' && task.status === 'pending').length;
	const verificationMode = value?.verificationMode ?? 'strict';
	const blocked = verificationMode === 'strict' && session?.verification?.stopBlocked === true;
	const unverified =
		!blocked &&
		verificationMode !== 'off' &&
		(session?.verification?.pendingEvidence || session?.verification?.completionIssue != null);
	const showSwarm =
		blocked ||
		unverified ||
		running > 0 ||
		session?.subagents?.length > 0 ||
		tasks.some(({ status }) => !['completed', 'cancelled'].includes(status));
	const shown = (panel === 'watermark' && showWatermark) || (panel === 'swarm' && showSwarm);
	useEffect(() => {
		if (panel && !shown) setPanel('');
	}, [shown, panel]);
	if (!readonly && !showSwarm && !showWatermark) return null;
	const toggle = (id, glyph, label, tone, accessibilityLabel) =>
		jsxs('button', {
			type: 'button',
			className: 'pp-pill',
			'data-tone': tone,
			'data-powerpack-hud': id,
			'aria-expanded': panel === id,
			'aria-label': accessibilityLabel,
			onClick: (event) => {
				trigger.current = event.currentTarget;
				setInsertFeedback('');
				setPanel(panel === id ? '' : id);
			},
			children: [icon(glyph), label],
		});
	const offload = session?.imageOffload;
	const command = panel === 'swarm' ? '/pp-swarm' : '/pp-handoff';
	const watermark = Number.isFinite(ratio) ? (ratio * 100).toFixed(1) + '%' : '';
	return jsxs('div', {
		ref: root,
		className: 'pp-session-hud',
		children: [
			readonly &&
				jsxs('span', { className: 'pp-pill pp-hud-readonly', children: [icon('lock'), t('readonlyBadge')] }),
			showSwarm &&
				toggle(
					'swarm',
					'pulse',
					[
						running && running + ' ' + t('hudRunning'),
						pending && pending + ' ' + t('hudPending'),
						blocked && t('hudBlocked'),
						unverified && t('hudUnverified'),
					]
						.filter(Boolean)
						.join(' · ') || t('swarmBoard'),
					blocked ? 'trigger' : undefined,
					t('swarmBoard'),
				),
			showWatermark &&
				toggle(
					'watermark',
					'gauge',
					watermark,
					ratio >= threshold ? 'trigger' : ratio >= warn ? 'warn' : undefined,
					t('contextBudget') + ' · ' + watermark,
				),
			shown &&
				jsxs('div', {
					className: 'pp-mode-popover pp-hud-panel',
					children: [
						jsx('h4', { style: ui.title, children: t(panel === 'swarm' ? 'swarmBoard' : 'contextBudget') }),
						panel === 'swarm'
							? tasks.length
								? jsx('ul', {
										children: tasks.map((task) =>
											jsxs(
												'li',
												{
													children: [
														jsx('code', { children: task.id }),
														['', task.role, task.status, taskVerdict(task)].join(' · '),
														jsx('small', { children: task.writeScopes?.join(', ') || t('readonlyBadge') }),
													],
												},
												task.id,
											),
										),
									})
								: jsx('p', { children: t('emptySwarm') })
							: jsxs('div', {
									children: [
										jsxs('div', {
											style: ui.row,
											children: [
												jsx('progress', {
													value: Math.min(1, Math.max(0, ratio)),
													max: 1,
													'aria-label': t('contextBudget'),
												}),
												watermark,
											],
										}),
										jsx('p', {
											children: t('billionStatus') + ' · ' + (session?.compaction ?? value?.compaction ?? '—'),
										}),
										offload &&
											jsx('p', {
												children:
													t(offload.type) +
													' · ' +
													t('imagesOffloaded') +
													' ' +
													offload.offloaded +
													' · ' +
													t('imagesKept') +
													' ' +
													offload.kept,
											}),
									],
								}),
						jsx('button', {
							type: 'button',
							className: 'pp-pill',
							onClick: () => {
								if (fillComposer(command, { requireEmpty: true })) setPanel('');
								else setInsertFeedback('hudDraftProtected');
							},
							children: t(panel === 'swarm' ? 'insertSwarm' : 'insertHandoff'),
						}),
						insertFeedback &&
							jsxs('div', {
								style: ui.stack,
								children: [
									jsx('small', { role: 'status', children: t(insertFeedback) }),
									jsx('button', {
										type: 'button',
										className: 'pp-pill',
										children: t('searchCopy'),
										onClick: async () => {
											try {
												await navigator.clipboard.writeText(command);
												setInsertFeedback('searchCopied');
											} catch {
												setInsertFeedback('copyFailed');
											}
										},
									}),
								],
							}),
					],
				}),
		],
	});
}

const memoryBytes = (text) => new TextEncoder().encode(text).length;
const memoryLimit = 16 * 1024;
function DotMemory({ dot, scopedSessionId, t }) {
	const dotId = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	const [open, setOpen] = useState(false);
	const [memory, setMemory] = useState(null);
	const [draft, setDraft] = useState(null);
	const [editing, setEditing] = useState(false);
	const [confirmClear, setConfirmClear] = useState(false);
	const [saving, setSaving] = useState(false);
	const [feedback, setFeedback] = useState('');
	const container = useRef(null);
	const trigger = useRef(null);
	const input = useRef(null);
	const saveController = useRef(null);
	const timer = useRef(null);
	function stopEditing() {
		setEditing(false);
		setConfirmClear(false);
	}
	function dismiss() {
		if (saving) return;
		if (editing) stopEditing();
		else setOpen(false);
	}
	usePopoverDismiss(open, container, trigger, dismiss);
	useEffect(() => {
		if (!open) return;
		const controller = new AbortController();
		setFeedback('');
		setMemory(null);
		void dot.memory(controller.signal).then(
			(value) => {
				if (!controller.signal.aborted) setMemory(value);
			},
			() => {
				if (!controller.signal.aborted) setFeedback('dotUnavailable');
			},
		);
		return () => controller.abort();
	}, [open, dot]);
	useEffect(() => {
		if (editing) input.current?.focus();
	}, [editing]);
	useEffect(
		() => () => {
			saveController.current?.abort();
			clearTimeout(timer.current);
		},
		[],
	);
	async function save(text) {
		if (saveController.current || memoryBytes(text) > memoryLimit) return;
		const controller = new AbortController();
		saveController.current = controller;
		clearTimeout(timer.current);
		setSaving(true);
		setFeedback('');
		try {
			const updated = await dot.updateMemory(text, controller.signal);
			if (controller.signal.aborted) return;
			setMemory(updated);
			setDraft(null);
			stopEditing();
			setFeedback('saved');
			timer.current = setTimeout(() => setFeedback(''), 2200);
			trigger.current?.focus();
		} catch {
			if (!controller.signal.aborted) setFeedback('saveFailed');
		} finally {
			saveController.current = null;
			if (!controller.signal.aborted) setSaving(false);
		}
	}
	if (!dotId || scopedSessionId !== dotId) return null;
	const text = draft ?? memory ?? '';
	const bytes = memoryBytes(editing ? text : (memory ?? ''));
	const action = (label, onClick, disabled = saving) =>
		jsx('button', {
			type: 'button',
			className: 'pp-pill',
			onClick,
			disabled,
			children: t(label),
		});
	const available = memory !== null;
	return jsxs('div', {
		className: 'pp-dot-memory',
		ref: container,
		children: [
			jsxs('button', {
				type: 'button',
				ref: trigger,
				className: 'pp-pill',
				'aria-expanded': open,
				onClick: () => (open ? dismiss() : setOpen(true)),
				children: [icon('spark'), t('dotMemory')],
			}),
			open &&
				jsxs('div', {
					className: 'pp-mode-popover pp-memory-pane',
					children: [
						jsxs('div', {
							style: ui.row,
							children: [
								jsx('small', {
									style: bytes > memoryLimit ? ui.error : muted,
									children: (bytes / 1024).toFixed(1) + ' / 16.0 KiB',
								}),
								available && !editing && action('editMemory', () => setEditing(true)),
							],
						}),
						editing
							? jsxs('div', {
									style: ui.stack,
									children: [
										jsx('textarea', {
											ref: input,
											rows: 6,
											maxLength: memoryLimit,
											value: text,
											disabled: saving,
											'aria-label': t('dotMemory'),
											onChange: (event) => setDraft(event.currentTarget.value),
											onKeyDown: (event) => {
												if (event.key === 'Enter' && !event.isComposing && (event.ctrlKey || event.metaKey)) {
													event.preventDefault();
													void save(text);
												}
											},
										}),
										bytes > memoryLimit &&
											jsx('small', { role: 'alert', style: ui.error, children: t('memoryLimit') }),
										confirmClear && jsx('p', { children: t('confirmClearMemory') }),
										jsxs('div', {
											style: ui.flow,
											children: [
												action(confirmClear ? 'clearSavedMemory' : 'clearMemory', () => {
													if (confirmClear) void save('');
													else setConfirmClear(true);
												}),
												action('cancelMemory', () => {
													if (confirmClear) setConfirmClear(false);
													else {
														setDraft(null);
														stopEditing();
														trigger.current?.focus();
													}
												}),
												action(
													'saveMemory',
													() => void save(text),
													saving || bytes > memoryLimit || confirmClear,
												),
											],
										}),
									],
								})
							: available
								? jsx(Markdown, { text: memory || t('dotMemoryEmpty') })
								: !feedback && jsx('p', { role: 'status', children: t('loading') }),
						!editing && draft !== null && draft !== memory && jsx('small', { children: t('memoryDraft') }),
						feedback &&
							jsx('small', { role: feedback === 'saved' ? 'status' : 'alert', children: t(feedback) }),
					],
				}),
		],
	});
}

function apply(ctx) {
	const t = ctx.locale.bind(LOCALE);
	const status = statusStore(ctx);
	const sidechat = createSideChatStore(ctx);
	const modes = createModeActions(ctx);
	const dot = createDotNavigation(ctx);
	const recovery = createDotRecoveryStore();
	const fillComposer = (text, options) => fillMainComposer(ctx, text, options);
	const drawerProps = { sidechat, status, locale: ctx.locale, t, fillComposer, dot,
		activeSession: () => activeMainId(ctx),
		activeSubscribe: listener => ctx.get('sessions')?.list?.subscribe?.(listener) ?? (() => {}),
		sessionRow: id => { const row = ctx.get('sessions')?.list?.getSnapshot()?.byId?.[id]; return { id, title: row?.displayTitle || row?.title || row?.projectionValues?.title }; },
	};
	const messages = (index) =>
		Object.fromEntries(Object.entries(translations).map(([key, texts]) => [key, texts[index]]));
	ctx.effect(installStyles, 'powerpack: UI styles');
	ctx.effect(() => ctx.locale.register(LOCALE, { en: messages(0), zh: messages(1) }), 'powerpack: locales');
	function register(name, options, component) {
		try {
			return ctx.slots.inject(name, () => ctx.slots.register({ name, locale: LOCALE, ...options }, component));
		} catch {
			// A host can omit an optional surface.
		}
	}
	ctx.effect(
		() =>
			ctx.configForms.whileServed([NAMESPACE], () => {
				const sharedForm = ctx.configForms.get?.(NAMESPACE);
				const entries = [
					['settings.section', { id: NAMESPACE, order: 900, label: 'DSH Powerpack' }, 'settings'],
					['plugins.bundle.config', { key: PACKAGE_NAME }, 'bundle'],
					['plugins.row.config', { key: PACKAGE_NAME + '#' + NAMESPACE }, 'row'],
					['plugins.item', { id: NAMESPACE, order: 900, label: () => t('title') }, 'item'],
				];
				const disposers = entries.map(([name, options, surface]) =>
					register(
						name,
						{
							...options,
							inject: () => ({ status, drawerProps, sharedForm, surface }),
						},
						Powerpack,
					),
				);
				return () => disposers.reverse().forEach((dispose) => dispose?.());
			}),
		'powerpack: settings and plugins surfaces',
	);
	ctx.effect(
		() =>
			register(
				'conversation.session.header.actions',
				{
					id: NAMESPACE + '-sidechat',
					order: 900,
					inject: (scopedSessionId) => ({ drawerProps, scopedSessionId }),
				},
				SideChatDrawer,
			),
		'powerpack: conversation launcher',
	);
	ctx.effect(
		() =>
			register(
				'conversation.input.dock',
				{
					id: 'powerpack-modes',
					order: -200,
					inject: () => ({ modes, dot, status, fillComposer }),
				},
				ModeDock,
			),
		'powerpack: new session modes',
	);
	ctx.effect(
		() =>
			register(
				'main',
				{
					key: dotPanelId,
					inject: () => ({ dot }),
				},
				DotPanel,
			),
		'powerpack: Dot destination',
	);
	ctx.effect(
		() =>
			register(
				'sidebar.panellist',
				{
					id: dotPanelId,
					order: -100,
					label: () => t('dotTitle'),
				},
				() => icon('spark'),
			),
		'powerpack: Dot entry',
	);
	ctx.effect(
		() =>
			register(
				'conversation.session.header.utilities',
				{
					id: 'powerpack-session-hud',
					order: 895,
					inject: (scopedSessionId) => ({ scopedSessionId, status, fillComposer }),
				},
				SessionHud,
			),
		'powerpack: session HUD',
	);
	ctx.effect(
		() =>
			register(
				'conversation.session.header.utilities',
				{
					id: 'powerpack-dot-memory',
					order: 899,
					inject: (scopedSessionId) => ({ dot, scopedSessionId }),
				},
				DotMemory,
			),
		'powerpack: Dot memory',
	);
	ctx.effect(() => {
		if (typeof document === 'undefined') return;
		const controller = new AbortController();
		void dot.binding(controller.signal).catch(() => {});
		return () => {
			controller.abort();
			dot.dispose();
		};
	}, 'powerpack: Dot binding');
	ctx.effect(() => {
		if (typeof document === 'undefined') return;
		function onShortcut(event) {
			if (
				event.defaultPrevented ||
				event.isComposing || event.keyCode === 229 ||
				event.repeat ||
				!event.altKey ||
				event.ctrlKey ||
				event.metaKey ||
				(event.key !== '/' && event.code !== 'Slash') ||
				!sidechat.getSnapshot().target || activeMainId(ctx) !== sidechat.getSnapshot().target ||
				status.getSnapshot().value?.capabilities?.sideChat !== true ||
				!status.getSnapshot().value?.sessions?.some(row => row.id === sidechat.getSnapshot().target)
			)
				return;
			event.preventDefault();
			void (sidechat.getSnapshot().open ? sidechat.close() : sidechat.open());
		}
		document.addEventListener('keydown', onShortcut);
		return () => document.removeEventListener('keydown', onShortcut);
	}, 'powerpack: SideChat shortcut');
	ctx.effect(() => {
		let previous = dot.getSnapshot();
		const release = dot.subscribe(() => { if (previous !== dot.getSnapshot()) { previous = dot.getSnapshot(); recovery.clear(); } });
		return () => { release(); recovery.clear(); };
	}, 'powerpack: Dot withdrawal lifetime');
	ctx.effect(() => register('conversation.input.activity', { id: 'powerpack-dot-send', order: 900,
		inject: (scopedSessionId) => ({ ctx, dot, status, recovery, scopedSessionId }) }, DotNativeSend), 'powerpack: native Dot send');
	ctx.effect(() => register('conversation.input.dock', { id: 'powerpack-dot-turn', order: -195,
		inject: (scopedSessionId) => ({ ctx, dot, status, recovery, scopedSessionId }) }, DotTurnDock), 'powerpack: Dot turn dock');
	ctx.effect(() => register('conversation.input.dock', { id: 'powerpack-dot-workers', order: -190,
		inject: () => ({ dot, status }) }, DotWorkerDock), 'powerpack: Dot worker dock');
	ctx.effect(() => () => sidechat.dispose(), 'powerpack: sidechat cleanup');
}

return {
	[Symbol.toStringTag]: 'Module',
	apply,
	name: NAMESPACE,
	inject: [
		'slots',
		'locale',
		'configForms',
		'remote',
		'remote.agentPresets',
		'sessions',
		'uiWorkspace',
		'conversation',
	],
};
	},
});
