window.__ModuleLoader__.load({
	id: '@local/dsh-powerpack',
	factory(require) {
// Canonical DSH Web host DOM selector registry & surface probe.
// Centralizes host DOM coupling so upstream DSH layout changes can be updated in one place.
const HOST_DOM = Object.freeze({
	conversationContent: '[data-conversation-content][data-conversation-session]',
	conversationScroll: '[data-conversation-scroll]',
	composerSeat: '[data-composer-seat]',
	composerBar: ':scope > [data-slot="conversation.composer.bar"]',
	composerCard: '[data-composer-card]',
	composerHero: '[class*="_composerHero"]',
	composerPlainInput: '[contenteditable="true"][data-phase="plain"]:not([aria-disabled="true"])',
	composerPlaceholder: '[data-composer-placeholder]',
	composerBlockingOverlay: '[aria-expanded="true"][aria-haspopup], [role="listbox"], [role="dialog"], [data-composer-composing]',
	composerStats: '[data-composer-stats]',
	composerStat: '[data-composer-stat]',
	rightbarCol: '[data-rightbar-col]',
	rightbarOpen: '[data-rightbar-fullscreen], [data-rightbar-open="true"], [data-slot="rightbar"]',
	chatFlowSlot: ':scope > [data-slot="conversation.chat.flow"]',
	conversationTabs: '[data-conversation-tabs] button[role="tab"]',
	chatFlowMessages: '[data-chat-flow-kind="user"], [data-chat-flow-kind="assistant-step"]',
	turnProcessButtons: '[data-chat-flow-kind="turn-process"] button[data-turn-process]',
	chatRunning: '[data-chat-running]',
	turnDurationNumber: '[class$="_durationNumber"]',
	sendButtonIcon: 'svg[viewBox="0 0 16 16"] path',
	sendButtonBusyIcon: 'svg rect, svg circle',
	sessionContainer: id => `[data-conversation-session="${id}"]`,
	sessionChatFlow: id => `[data-conversation-session="${id}"] [data-chat-flow]`,
	sessionContent: id => `[data-conversation-content][data-conversation-session="${id}"]`,
});

function probeHostSurface(doc, sessionId) {
	if (!doc || typeof doc.querySelector !== 'function') {
		return { available: false, conversationContent: false, composerCard: false, composerSeat: false, rightbarCol: false, chatFlow: false };
	}
	const contentSel = sessionId ? HOST_DOM.sessionContent(sessionId) : HOST_DOM.conversationContent;
	const flowSel = sessionId ? HOST_DOM.sessionChatFlow(sessionId) : '[data-chat-flow]';
	const conversationContent = Boolean(doc.querySelector(contentSel));
	const composerCard = Boolean(doc.querySelector(HOST_DOM.composerCard));
	const composerSeat = Boolean(doc.querySelector(HOST_DOM.composerSeat));
	const rightbarCol = Boolean(doc.querySelector(HOST_DOM.rightbarCol));
	const chatFlow = Boolean(doc.querySelector(flowSel));
	return { available: conversationContent || composerCard, conversationContent, composerCard, composerSeat, rightbarCol, chatFlow };
}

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
	chatMode: ['Chat', '聊天'],
	workMode: ['Work', '工作'],
	workMenu: ['Choose work preset', '选择工作预设'],
	nativeHeroPlaceholder: ['Describe what you want to build, / commands, @ files or sessions', '描述你想要构建的内容, / 调用指令, @ 文件或对话'],
	chatHeroPlaceholder: ['Ask something', '问点什么'],
	workHeroPlaceholder: ['Describe what you want to get done', '描述你想完成的任务'],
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
	modeDraftKept: ['Draft kept.', '草稿已保留。'],
	continueInWork: ['Continue in Work', '去工作模式修改'],
	chatHandoffFailed: ['Could not open a work conversation.', '无法打开工作会话。'],
	chatHandoffCopied: ['Handoff copied. Paste it into the composer.', '已复制交接摘要，可直接粘贴。'],
	chatHandoffManual: ['Review or copy the excerpt before using it.', '请先核对摘录，需要时再复制。'],
	chatHandoffFilled: ['The excerpt is ready in the draft. Review before sending.', '交接摘录已填入草稿，请核对后再发送。'],
	chatHandoffIncomplete: ['Incomplete context. Read the original Chat before starting work.', '上下文不完整，请先看原聊天再开始工作。'],
	chatHandoffAttachmentsOmitted: ['Images and attachments weren’t transferred.', '图片和附件未转移。'],
	chatHandoffPreview: ['Handoff preview', '交接预览'],
	chatHandoffFrom: ['From Chat', '来自原聊天'],
	chatHandoffReadOriginal: ['Read the original', '需查看原聊天'],
	chatHandoffAvailable: ['Excerpt available', '可查看摘录'],
	chatHandoffCopy: ['Copy excerpt', '复制摘录'],
	chatHandoffCopyFailed: ['Could not copy. You can select the text manually.', '无法复制，可以手动选中文字。'],
	chatHandoffOpenSource: ['Open original Chat', '打开原聊天'],
	chatHandoffOpenWork: ['Open work conversation', '打开工作会话'],
	chatHandoffRestore: ['Restore preview', '恢复预览'],
	chatHandoffRestoring: ['Restoring preview…', '正在恢复预览…'],
	chatHandoffTemporary: ['This preview is available only until the page is reloaded.', '这个预览只保留到页面刷新前。'],
	chatHandoffExpired: ['This preview is no longer available. Review the original Chat instead.', '预览已不可用，请回原聊天查看。'],
	chatHandoffRestoreFailed: ['Could not restore the preview. Try again or review the original Chat.', '暂时无法恢复预览，可以重试或回原聊天查看。'],
	modeCopyExample: ['Copy example', '复制示例'],
	modeExamples: ['Example prompts', '示例提示词'],
	chatExampleProject: ['Map the project', '梳理项目结构'],
	chatExampleError: ['Analyze an error', '分析报错'],
	chatExampleOptions: ['Compare options', '比较实现方案'],
	workExamplePlan: ['Make a plan', '制定计划'],
	workExampleFix: ['Fix and verify', '修复并验证'],
	workExampleReview: ['Review changes', '审查改动'],
	modeExampleCopied: ['Example copied.', '已复制示例。'],
	modeExampleCopyFailed: ['Could not copy. You can select the example below.', '未能复制，可选中下方示例手动复制。'],
	chatPromptRead: ['Map the project directories and entry points', '梳理这个项目的核心目录结构与主入口'],
	chatPromptCompare: ['Analyze this error log without changing code:', '只读分析一段报错日志（不改代码）：'],
	chatPromptOptions: ['Discuss trade-offs before changing files:', '先讨论实现方案的利弊权衡，暂不修改文件：'],
	workPromptPlan: [
		'Draft a plan and acceptance criteria before changing code:',
		'先拟定实现计划与验收标准，确认后再动代码：',
	],
	workPromptTest: ['Fix this issue and run the relevant checks:', '定位并修复以下问题，修改后运行相关测试：'],
	workPromptRead: ['Review uncommitted changes and report risks', '只读审查当前未提交改动并汇报风险点'],
	dotTitle: ['Assistant', '助手'],
	dotOpening: ['Opening Assistant…', '正在打开助手…'],
	dotRetry: ['Retry', '重试'],
	dotStartFresh: ['Start fresh Assistant (keep memory)', '新建助手对话（保留长期记忆）'],
	dotArchiveTitle: ['This Assistant chat needs an update', '旧助手对话无法打开'],
	dotUnavailableTitle: ['Assistant could not open', '助手暂时打不开'],
	dotStartFreshTitle: ['Start a new Assistant chat?', '新建助手对话？'],
	dotArchiveHistoryLabel: ['Old chat', '旧聊天'],
	dotArchiveHistoryValue: ['Kept unchanged on this computer', '原样保留在本机'],
	dotArchiveMemoryLabel: ['Long-term memory', '长期记忆'],
	dotArchiveMemoryValue: ['Available in the new chat', '带到新对话'],
	dotStartFreshConfirm: ['Confirm new Assistant chat', '确认新建对话'],
	dotStartFreshCreating: ['Creating new chat…', '正在新建…'],
	dotStartFreshFailed: ['Could not create a new Assistant chat. Try again.', '无法新建助手对话，请重试。'],
	cancel: ['Cancel', '取消'],
	dotUnavailable: ['Assistant is unavailable. Try again.', '助手暂不可用，请重试。'],
	dotArchive: [
		'This version cannot open the existing Assistant archive. Use the previous DSH version to read that chat.',
		'当前版本无法打开已有的助手档案。可用原来的 DSH 版本读取旧对话。',
	],
	dotOwner: [
		'Dot needs an authenticated owner. On a single-user loopback host, enable legacy compatibility in Settings → DSH Powerpack.',
		'Dot 需要 owner 身份。单人回环宿主可在「设置 → DSH Powerpack」开启本机兼容。',
	],
	dotMemory: ['Long-term memory', '长期记忆'],
	dotOptions: ['Assistant options', '助手选项'],
	dotStats: ['Session statistics', '会话统计'],
	dotStatsEmpty: ['No statistics available yet.', '暂时没有可用统计。'],
	dotOptionsBack: ['Back to Assistant options', '返回助手选项'],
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
	handoffDot: ['Hand off to Assistant', '交给助手规划'],
	handoffWorkspace: ['Dot belongs to another workspace. Nothing was transferred.', '助手绑定在另一工作区。内容未转交。'],
	handoffUnavailable: ['The source session changed. Nothing was transferred.', '来源会话已切换或不可用。内容未转交。'],
	sideInternal: ['Open this companion from its source conversation.', '请从来源会话打开伴生聊天。'],
	dotQueued: ['Queued for a later turn', '已排队，本轮结束后处理'],
	dotAwaitingReply: ['Waiting for Assistant reply', '等待助手回复'],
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
	dotStopUnconfirmed: ['Stop unconfirmed. Check the current turn.', '停止结果未确认，请核对当前回合。'],
	dotRecoveryReady: ['Withdrawn message: restore to draft when ready.', '已撤回，点击填入草稿继续编辑。'],
	dotRecoveryUncertain: ['Withdrawal unconfirmed. Check the queue and transcript before restoring.', '撤回结果未确认，请核对队列和聊天记录后再恢复。'],
	sideEdgeHint: ['SideChat · Alt+/', '伴生聊天 · Alt+/'],
	sideCollapse: ['Collapse SideChat', '收起伴生聊天'],
	sideChecking: ['Checking SideChat availability…', '正在检查伴生聊天是否可用…'],
	sideLocalOptIn: ['SideChat requires legacy local compatibility in Powerpack settings.', '伴生聊天需要在 Powerpack 设置中启用旧版本机兼容。'],
	sideTurnOff: ['SideChat is turned off in Powerpack settings.', '伴生聊天已在 Powerpack 设置中关闭。'],
	sideNotEligible: ['SideChat is unavailable for this conversation.', '当前会话暂不可用伴生聊天。'],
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
	sideInsertMain: ['Insert into main chat', '插入主聊天'],
	sideMoreActions: ['More reply actions', '更多回复操作'],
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
	arrowLeft: 'M19 12H5m7-7-7 7 7 7',
	arrowRight: 'M5 12h14m-7-7 7 7-7 7',
	spark: 'M12 2c.8 6.2 3.8 9.2 10 10-6.2.8-9.2 3.8-10 10-.8-6.2-3.8-9.2-10-10 6.2-.8 9.2-3.8 10-10Z',
	lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
	sliders: 'M11 5h9M4 5h2m5 7h9m-16 0h2m5 7h9m-16 0h2m3-14a1 1 0 1 0-2 0 1 1 0 0 0 2 0zm0 7a1 1 0 1 0-2 0 1 1 0 0 0 2 0zm0 7a1 1 0 1 0-2 0 1 1 0 0 0 2 0z',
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
// BEGIN GENERATED ASSISTANT PIXEL ASSETS
const assistantPixelArt = Object.freeze({
  "idle": "data:image/png;base64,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",
  "thinking": "data:image/png;base64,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",
  "happy": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAMAAACdt4HsAAAC/VBMVEUAAAD48OgIGFAQGFj46OAIGFhAePgQGFBAgPg4ePj46Oj/8Oj///8QGGBIWMgwSMD4+P/4+PgIEEgIEFA4SMAQIGAoOKj48PA4UMAQIGgwSLhAUMAIGEhAgP8IEFj/+PBAUMhIiPg4UMj/+PgYKIAoQLA4gPj44OBAWMhYmP9QkP9IYMjQ4P/o4OAQEED/6Oj2tkgYIFj/8PBIiP8wSMhAiPgACEjw8PhIkPgYKHhQWMgIGGBAiP8YIHBYYMhoaNBQYMgoOKAgOKAgOKggQLBpsv9IkP9gmPg4SLhYkPhYmPgACEBIgPjo2OAgMIgIGGggKIAQIHD4sLD/sLD4oKg4aOBAYODw2Ng4aOgIEEAICEA4eP8oSLh4eJj4//8gKGAAADhQkPj44NhwcIggOJgwQLAoOJgwQLgoOLBoeOggMJhgcOAYIHhgaNAoMHBoaMgQEEgoQLhwaMhAWNDQ6P/Y6P8QEDjg8P/ogIj/6OD4qKgoSMAgQKjw8PDo0NgAEFggQLgQKIAgSMAYMJA4cPgwWNgwUNAoSLAwcPgoQKj/9cEwaOiQkKiQsPiAoPCgoMgoKFjAuNg4SMgAEECQsPA4WMDY2PBQiP+40P9QiPjw+P////hgaIgAAEAQGEiAcJAgKFj48OAQIFiIiKBAcOBYkPBQaMhAQHBISHCgsOBQmPg4aNAYKIgwQKhwgOhQYNAwQKBYoP/46Ng4QIhgaMggMICgqMi4wNggKHBIQJBwcNBweNBAQJAgKHjw4PBAcOhIUMgoMIhQUJh4cNAIEDiooLhAaODI2PggEDBwcJB4cIhoYICIeJCQiJiQgJggEDhISKBAULi4wOjY6PhAOJBAOIDQ4PgwcPBASLj40ND/uLjoiJD4wMA4UNDw0NhgaNj4mKAAEFD/8OBAcNh4eKAoKGgwUMiAgLAIEGDg4OgIEGggMJAoSMjw4OAIGHDo6Ojw2OD/6NDw0NC4oMBgoP8wYNgoUMhgoPigyP9AePA4gP/guKDwqGDw4NgYGFDCLDmWAAAAAXRSTlMAQObYZgAAAAhhY1RMAAAAEgAAAACTbQTyAAAAGmZjVEwAAAAAAAAAQAAAAEAAAAAAAAAAAAADAAoAAMlVr1UAAASpSURBVHja7VZXkBVFFJ1OMz05vHnzcticd2tzzlvkXeLCknPOOS+SoRQQRQRzwjXnHEAxYs6KYs6IERUUtazn+r/9XpVVfnB+Zqqn7rmn+8y9fTnuLM7iP4cFY0g8HvI8pTyfMMMovhtiggwqP9pyu30+S3QlFI9EPtz9kuAekDi6OzNMTACHeLX7eW6iZ+hGnAsKMSSoQEViEsAYAyyguDkK0XkY79gJMPCM2SVLIGOsFR/B+RgU9eqNgazr+m5J7wNwJC4RAgZScTEGEvZf4PXqfgwABnHEXwhwcVIx3tPXAzINo+QiCQAApEL2/EDaK5pKPyVrnBwBEsDYJUAMxjMTTAAgSbm41Ng3cb95CZYjl16mKEb/skKh/4TL2QRgUGoMQIgQCBG8YtKkK716snqVqzzZ1gUmgqtbUVuy3aePbet+/Zpr3ZOT9esqsrMOEN1mIhhLdH9OrjfHa19v5+RM6brBd6OipPTLvgklJ7MQoKl6jq773T5VdftUn+p2KkvssKGYbsM0WQgsv+2f5lYdbyDVGwh4vW22jVTLIDebFnEhhh1M129xz3Ci0UAgNTpT0zJvDXjt7CRjYEWp0pfJhNRUdZZjz87UBg2qmnnb7dodlZVtfZVe1XcOqDFUpjKsdZzZmqbNuevuuXPr6u65FwwKoPsGKCllSfez/Uhp07xRTdPmSVJ9fX39/DzgeSDgVT2RvAVsvXzh9NpoVGuQsIwfXPTQw49gSQKPapkHW1EJQ3MUBHvxodqo9tjjID8/Hx9+YhGY/GR+ylNztEzf04v9PXcW4ZncJUvHqZr27LIjzz2fj6XWFxa8+NKyl19pePW13Nwlr/eswYJLl7trtYY3ZCDJEgYFcqyW36yqahz/Vq6bqcGTpsFvv9NQd3TIuwXSivdWYLBy6LH5dZqFHJWtmb5fQlwfqB9+NGSIDFatGibJ8tBhVeGPgeWsJgwetIvDZ8kyLlhTSSQsfTIMy0V5MNW3FsgADReDPesXxeEIg06QRkYpFco6aH1qVpDPZnwelmXhC17s0QXI86Fz+mesTfky7ysly8iamJ1tlMrm+q/LMyKDRZ5CBgk8vyGPNFV7wAh0/Jusja7evbE80EktOME4KpBNPH8OgRnfyvOA/N3A5u+X1/wAAKx2NolTCJMNlE/fnNbSjIgH/Ljyp5M/GzUu0pLWvIXSX5hKAVFKxV/TWtIQBgAUjDilnO4HW7Z0iDwvEoab/jfKi7+HqLg5OEI+84dkZiT1MhS4MMSLg0WRspyBRSyRtqfDrcgj/YnxX6Zitlqwg4ocJEHGm6WGblDLm9fvWBOG4Y1QnXJ6f9PIbWNiX1h6YswIKm4NmmbT8fYdBw6d2rfc2W0SwnGQdHSw+cDFpktBMj1KnmKUpyitXcGRMVpKNyH2K7pTHlpY5kqRrLIgOrF6W5ikU5oex7wW7DQPnjwznrOOHZ0ET4shmk5D/Mg4ZoSuI4qnczfXJUU8EaC69uxEIUrb4yBYd7ipWSjjBFzkKYrEdg4pDdHV7DNj43ZjrxPkuOrtu457/lmpTA/xbXFM6m6nKZa4caoypvFfdyHh4gdCECLuLP7f+BsDDuzUK4DzIwAAABpmY1RMAAAAAQAAACEAAAAyAAAADwAAAAkAAQAKAAA8MtatAAAElGZkQVQAAAACeNqVlXdwFVUUh/e23bu9vN19vaT3ZNJ7z5BQEmog9N5776GFNgqIIoK9Yey9F1Cs2Lui2DtiRQVFHWfzwvBU4oznn93Z/c4599x7zu8yzP80Azr2HwBkWUpZtmdkBBs1vidEZkcaluX1Grzr7ADi2VD0pac0iB8Z9YU9hGAQK0ef5/S4UAsxLsg51lMMGfFxAGMMMIf+DeWiczHeth1g4B61QxRAymjjH8R5GOT1asRAVFV1p6A2ARz+exgOAyE/HwMB+873eFQfBgCDWOACgPPj8vGu3m6QqmkFFwoAACDkxkQAwm5el/pIaWPEMBAAxi4OYjD2DDEOgDjpokJtz/i9+sVYDF9yqSRpfYtyub7jLusOgUGh1g8hQiBE8PIJE67wqPHyla7ieFPlosRVzagl3mxqMk3Vp159jTUxXr22JD1tH1HNKDGaqL6MTE+Gx7zOzMiY1Hm99wZJSuiTfiOKj+8i0GQ1Q1V9lleWLa/slS27tMAMaZJuabreRRg+0zfFkm2PP9Hj93s8LaaJZEMjN+kGcSEnyVT1ZmuaHYn4/YmR6YqSeovfY6bHaf1LCqXe0VISE+UZtjkzVRkwoGz6rbcpt5eWtvSWepXf0a9C626IStueqSjKrDvvmj27qurue8AAP7q3n5RQFHdf944lTfFEFEWZIwjV1dXVc7OA+36/R3aHs+Z1j8D8qZWRiFIjYBE/sODBhx7GggAeUVL3N6MCp2E5zlx4oDKiPPoYyM7OxgcfXwAmPpGd8OQsJdX71EIf4hju6cxFi8fIivLMkkPPPpeNhebn573w4pKXXq555dXMzEWvQWcQFy+1KpWa10UgiAIGOaJz9G+UldWOfTPTis4FqRv41ts1VYcHvZMjLHt3GQbLBx+ZW6UYyJa7O/i9AuJ6X/7gw0GDRLBixRBBFAcPKQt9BAx7JXEqaeWHzhBFnLOqlAhY+HgIFvOyYKJ3NRABGsoHGIbw/FCEQTtIIiOkEmkNND7RS8in0z4LiSL3OctzjiAE1/ZNWZ3wRdaXUpqWNj49XSsU9XVfFaeEB/IshU4Qll2fRerK3WAYOvp12gZXYyMW+9uJOcdOSwnpYNm1BKZ8I84B4rf9679bWvE9ALDc7uAnkWgxlE3emNRQj4gb/LD8x+M/aRUu0pBUv4nSn6PHgiil/C9JDUkIAwByhp2QTvaBDZvaeJbliSMUv1KW/y1I+Y2BYeKp3wU9Ja6XJsH5QZYfyPO0ax0GMXjamgw3I7fwB8Z/6pLebMA2yjOQBE6PVAVdLxfXr9u2KgRDG6A86eTeuuFbRjl/uvrUKYfymwO6Xne0ddu+Ayf2LLV36oQwDCRtbeS0kELIcILulrIkrThBau4MDHf8KO1AMQLQLg7OLXIlCEZRAB1buSVEkilNjlXFQLu+//ipsYxx5PAEeJIP0mQaZIfHakjnIcndvpPpFMLuMJBdu7ajIKWtscSag3X1XBHD4Tx3XtjJDikN0pUx2lq7VdttBximfOuOo+6uL6XJQbYl9l6w7DrHtXayNKq2exMgOausIghjS/wLr77s1GdwQU8AAAAaZmNUTAAAAAMAAAApAAAANAAAAAcAAAAHAAEACgAAEANWKwAABKVmZEFUAAAABHjazZV1lBVVHMfn1sydjjczr2O7d9nu3kPvkgtLd3f30qUCoohgF67dHaCY2K0odiMmKijq8TzW43nv8WT/9ffPzLn3M9/f/d35BcPENQOGjenaIMtSyrJdo8PZTuO7QmV2hGFZbrfBO84OIp4NdL505R7xIzq1YBeSDGLlzue5XQZkIcYBubDFbHSL1ZQRnwAwxgBziPtPMh+dh/G27QAD58gdogDSRhn/ct3O6RbBno9BQfceGIiqqu4U1J4AB7m4mhwGQmEhBgL2XOByqR4MAAbxyAsBLkwoxLt6OUG6phVdJAAAgJB/ZtAcEHbzutRbyhgtBoEAMHZwEIMxZ5JjAUiQLi7W9ozbq1+CxeCll0mS1qckn+sz9vIYSQyKtb4IEQIhgleMH3+lS02Ur3KUJpoqF01e3YxaEs2ePU1T9ajXXGtNSFSvK8vM2EdUM5ocRVRPVrYry2Veb2ZlTey4wX2jJCX1zrwJJSZGkWiSmqWqHssty5ZbdsuWXV5kBjRJtzRdjyINj+mZbMm2y5vs8npdrhbTRLKhkZt1gzhQpPMp6i3WVDsU8nqTQ9MUJf1Wr8vMTND6lRVLvaJDT06Wp9vmjHSlf/+KabfdrtxRXt7SS+peeWffKk2OTqJq256hKMrMu+6eNaum5p57QX8vuq+vlFSScH/MzadMdoUURZktCLW1tbVzcoDzAa9LdgZz5saU7rwp1aGQUidgET84/6GHH8GCAB5V0vc3o6LIguI4c8GB6pDy2OMgNzcXH3xiPpjwZG7SUzOVdPfTCzwRKc09k71w0WhZUZ5dfOi553Ox0PzC3BdfWvzyK3WvvpadvfB1GNlgFi2xqpW6N0QgiAIGeWI45d6sqKgf81a2FV3PpGHA2+/U1Rwe+G6esPS9pRgsG3RkTo1iIFuOqbT3i4jjA/nDjwYOFMHy5YMFURw0uCLwMTDsFSQy8lZ+yHRRxHkry4mAhU8GY7EgBya7VwERoCG8L8I1zw9BGLSDFDJcKpNWQ+NTvYx8NvXzgChyX7A8F9kI/Wv6pK1K+jLnKylDyxiXmakVi/rar0vTggN4lsJIUZZdl0MaKp1gKDr6TcZ6R48eWOxnJ+cdi22lZAPLriEw7VtxNhC/69f4/ZKqHwCAlfYGfiKJDp6yqRtTmhoRcYIfl/10/GetykGaUho3UfpL9G9HlFL+15SmFIQBAHlDT0gne8OmTW08y/IkskH+Rln+dz/lN/qGiqf+EPS0hO6aBOf5WX4Az9OocxrE4GlrKtyMnMKfGP+lS3qzAdsoz0Dii20NVXSdXNq4dtvKAAysh/LEk3sbhm0ZGd6JqqNw+JTf7NP1hqOt2/YdOLFnib1TJ4RhIGlrI7GDCEKGE3SnlCNppUlSc4dvWPh7SjegOM27XRyUX+JIEowSHzq2YkuApFKaGm+K+Nr1/cdPjWGMI4fHw5O8n6ZSPzss3jzoOCQ523cyHULQGQSyY9d25Ke0NR65+mBDI1fCcLjAWRAMnw5S6qcr4sym+q3abtvHMJVbdxx1nl4pT/WzLfHmsGU3hKXqJ0kj6/+5PEjOOuoQhIj5v9jfiPnu3sOpNVkAAAAaZmNUTAAAAAUAAAAhAAAAMwAAAA8AAAAFAAEACgAAQjXGogAABJNmZEFUAAAABnjarVVllBZVGJ5bM3c6vpn5OrZ792x376F3yYWlu7t7qaWOAqKIYBeu3R2gmNitKHYjJioo6vHMfsvhQ/n++fyZOTPP+7z3vfd9n8swZ8GADpj4gCxLKcvGp4xgo+DjUWR2pGFZXq/Bu85NQDwbir7ES4P4kdFYGEeCQawcfZ4Xd6EWYlyQcxBPQ0Z8AsAYA8yh/5Ly0fkYb9sOMHCP2iEKIG208S/GBRgU9OiJgaiq6k5B7QVw+GwZDgOhsBADAfsu9HhUHwYAg1jCRQAXJhTiXb3dIF3Tii4WAABAyI9RAMJuXpf6SBljxDAQAMYuDmIw9gxjHAAJ0iXF2p7xe/VLsRi+7HJJ0vqW5HN9x13RLYFBsdYPIUIgRPDKCROu8qiJ8tWu0kRT5aKMa5pRS6LZq5dpqj712uusiYnq9WWZGfuIakYZo4nqy8r2ZHnMG8ysrEmdN3pvkqSkPpk3o8TELgaarGapqs/yyrLllb2yZZcXmSFN0i1N17sYhs/0TbFk2+NP9vj9Hk+LaSLZ0MgtukFcyEkyVb3VmmZHIn5/cmS6oqTf5veYmQla/7JiqXe0lORkeYZtzkxXBgyomH77Hcqd5eUtvaUelXf1q9K6G6LatmcqijLr7ntmz66pufc+MMCP7u8nJZUkPNC9YylTPBFFUeYIQm1tbe3cHOB+0O+R3eGced0jMH9qdSSi1AlYxA8tePiRR7EggMeU9P3NqMhpWI4zFx6ojiiPPwFyc3PxwScXgIlP5SY9PUtJ9z6z0Ic4hns2e9HiMbKiPLfk0PMv5GKh+cV5L7285JVX6157PTt70RvQGcTFS61qpe5NEQiigEGe6Bz9WxUV9WPfzraic0EaBr7zbl3N4UHv5QnL3l+GwfLBR+bWKAay5e4O/qCIuD6UP/p40CARrFgxRBDFwUMqQp8Aw15JnEpa+aEzRBHnrSonAhY+HYLFghyY7F0NRICG8gGGITw/FGHQDlLICKlMWgONz/Qy8vm0L0KiyH3J8pxjCMG1fdNWJ32V87WUoWWMz8zUikV93TelaeGBPEuhI8Ky63NIQ6UbDENHv83Y4OrZE4v97eS8Y6ethHSw7FoC074T5wDx+/6NPyyt+hEAWGl38JNItBjKpm5MaWpExA1+Wv7z8V+0KhdpSmncROmv0WNBlFL+t5SmFIQBAHnDTkgn+8CmTW08y/LEMYrfKcv/EaT8xsAw8dSfgp6W0EOT4Pwgyw/kedq1DoMYPG1NhZuRW/gL4791SW82YBvlGUgCp0eqiq6XSxvXbVsVgqENUJ50cm/D8C2jnD9dfeqUQ/nNAV1vONq6bd+BE3uW2jt1QhgGkrY2ctpIIWQ4QXdLOZJWmiQ1dwaGO3GUdqAYA2gXB+eXuJIEoySAjq3cEiKplKbGumKgXd9//NRYxjhyeAI8yQdpKg2yw2M9pPOQ5G7fyXQKYXcYyK5d21GQ0tZYxpqDDY1cCcPhAndB2MkOKQ3SlTHeWr9V220HGKZy646j7q4v5alBtiX2XrDsBie0frI0qr57EyA5p60iCBHz/+Ifm53s1BpYir0AAAAaZmNUTAAAAAcAAAA0AAAAMwAAAAcAAAADAAEACgAAW3h3hAAABLtmZEFUAAAACHjaxVZlmBZVFJ5bM3c6vvnm69ju7m56l1xYuru7l04FRBHBLly7O0AxsVtR7EZMVFDUx+dz9RF0Z+OX58/cZ2beec8998z7HoZpMwwYCaZLAVmWUpbtEmoY2xp8F1AyO9xwOj0eg3d0GoN4Nti66EJ+iB/eygA7T8QgVm69ntWVOjgR44BcJLrAJCM+CmCMAeZQp3BZ6GyMt20HGLhG7BAFkDDS6Bh0DgbZ3bpjIKqqulNQewAcapMs87Q1h4GQk4OBgL3nut2qFwOAwZmv1/0bdB7AOVE5eFdPF0jUtNzzBQAAELL+A8rM3Jr5N4wDwm5el3pJSaPEEBAAxg4OYjD6dEjd1rq6M5jGABAlXZCn7Rm7V78Qi6GLLpYkrXd+Ftd7zCV26XEAgzytD0KEQIjgpePGXeZWo+XLHQXRpsqdCfqnCuCKetQQbfboYZqqV73yKuf4aPXqwuSkfUQ17Q6MG0lUb0qqO8VtXmOmpExoudZznSTF9Eq+HkVH24HQRDVFVb1Ojyw7PbJHdlpFuWZQk3Snput2IMNreic5Zcvti3X7fG53g2ki2dDIDbpBHMgmu8nqjc4pVjjs88WGpypK4k0+t5kcpfUtzJN62nUQFxsrT7PM6YlKv37FU2++Rbm1qKihp9St5LY+pZps295lljVdUZQZt98xc2Z5+Z13gX4+dHcfKSY/6h77bo2b5A4rijJLECoqKipmpwHXvT637AqlzbHXrbmTy8JhpVLAIr5v3v0PPIgFATykJO6vR7k2YsFx5vwDZWHl4UdAeno6PvjoPDD+sfSYx2coiZ4n5nvb/hu5J1MXLBwlK8pTiw49/Uw6FuqfnfPc84teeLHypZdTUxe8Am2UeOFiZ5lS+aoIBFHAIEOM/BevFRdXjX491WkrZqS6/xtvVpYfHvBWhrDk7SUYLB14ZHa5YiBLtheUd3KJ4135vfcHDBDBsmWDBFEcOKg4+AEwrOXEpnaN/OBpoogzVhQRAQsfDsJidhqM9awEIkCDeX/bufH8YIRBM4gjw6RCaRU0PtILycdTPgmKIvcpy3M27hJY3TthZcxnaZ9LSVrS2ORkLU/U13xRkBDqz7MU2lCx7No0Ul3iAkPQ0S+T1jm6d8diXys241g7VkXWs+xqAhO+EmcB8eu+Nd8sLv0WAFhirecnENvyUTZ+Q1xtDSIu8N3S74//oJU6SG1czUZKf7RtPUQp5X+Kq41DGACQMeSEdLIXrN3YxLMsT2xc52fK8r8EKL/BP0Q89augJ0R10yQ4N8Dy/Xme2u3JIAZPG+PhJuQSfsP4d13S6w3YRHkGEn878l9K18oFNWu2rQjC4DooTzi5t3ro5hGRJ3YaESkg5Tf5db36aOO2fQdO7Fls7dQJYRhImppIOwMEhAwn6C4pTdIKYqT6Fv/QyKcoXY/at6hmcWBWviNGMPL96NjyzUEST2l8Bz7vb9b3Hz81mjGOHB4HT/IBGk8D7NAOvLDlkORq3sm0CCFXCMiOXdtRgNLGDkCrDlbXcPkMh7Nd2aHITiClAbq8/Zmiaou22/IzTMmWHUddf94pig+wDR1MYE6rOkJQNVEaUfXXSUDS2XECQYiY/zn+APIv8ZB1poOsAAAAGmZjVEwAAAAJAAAANAAAAAYAAAAHAAAADQABAAoAABkUIt8AAAC7ZmRBVAAAAAp42n3QSQrCQBQE0K7kS2OnpVsiGNwEXekuGqMniPMZHHKcrJzn6aiCC+koWIu/e1TxGWMBM7IktHp9gqOUWgk1APmcZRK/r4k4QYQhQVBl7XmqQgDhFwVBGnzYBhRWQ9oOy6hr3d4JABBNk8RpHGeaOMQ+X5Qj2Zg6PgSIXG4RZn/nzYGqPET6uDgVz+T4l6uUetxp8vH89oWMIkKkJ7ady1mWbd2T5OGpWuHpdmslZb7jBWzQGl84gpxnAAAAGmZjVEwAAAALAAAANQAAADIAAAAGAAAAAwABAAoAAPQKEUEAAAS6ZmRBVAAAAAx42q2WZZgVZRTH71sz73TcuXM7tru7m1p2yYWlu7tjYelUQBQR7MK1uwMUE7sVxW7ERAVFfXyu6weUnXvZ5/F8mXlm5jf/8/7fmXOOzfZ/hg7D0U0IMgylDNM9bDjTGVx3MIkZoTscbrfO2c8eQhwT6DzpToqIG9GpAbshZUOM1Hk8p1tmOJDNDtlwWD+TfYaWhLgYgDEGmEVngg1dUDnoXIy3bQcYOEfuEHiQNErvgsrO3pp9OnceBrk9emIgKIqyk1d6ARz8l1xDw9aGhv9qsRjweXkY8NhzvsuleDAAGETL8AKA82Ly8K7eTpCsqvkX8gAAwOd0QZ2uBPjdnCb2EVNGC0HAA4ztLMRgTGTLxwIQI15UoO4Zt1e7GAvBSy4VRbWxMIdtHHuZJcQCDArUvggRAiGCl48ff4VLiZWutBfFGgprTV3VhJpjjV69DEPxKFdf45gQq1xbnJqyjyiGNTWKKJ60dFeay7jOSEub2HG9+wZRjOuTeiOKjbWk0CQlTVE8DrckOdySW3KYJflGQBU1h6pplpTuMTyTHZLp8sa7vF6Xq9kwkKSr5CZNJ3ZkleAU5WbHVDMU8nrjQ9NkOfkWr8tIjVH7FReIva0tjI+XppvGjGS5f//SabfeJt9eUtLcW+xRdkffclWy/rEqTHOGLMsz77xr1qzKyrvvAf296N6+YlxhzH0Rdjlhsisky/Jsnq+qqqqakwGc93tdkjOYMTdCOZs3pSIUkqt5LOAH5j/40MOY58EjcvL+JpRvVUBY1lhwoCIkP/oYyMzMxAcfnw8mPJEZ9+RMOdn91AIP6tp59un0hYtGS7L8zOJDzz6Xifmm5+e+8OLil16ufuXV9PSFr0GrIr1oiaNCrn5dALzAY5AlhH+TN0pLa8a8me6wrnGkdsBbb1dXHh74Tha/9N2lGCwbdGROpawjU4pQ0d7LJ/b3pQ8+HDhQAMuXD+YFYdDg0sBHQDfbiJWDLdyQ6YKAs1aUEB7zHw/GQm4GjHevBAJAQzifRXocNwRh0A4SyHCxWFwF9U+0YvLp1M8CgsB+znCsVfPxr25MWhn3RcaXYoqaMi41VS0QtDVfFSUFB3AMhVZiDLM2g9SWOcFQdPTrlHX2nj2x0M+MzzoWqZWR9QyzmsCkb4TZQPi2X913S8q/BwCWmeu5icTaRMokbkior0PECX5Y9uPxn9RyO6lPqNtI6c/WnyGilHK/JNQnIAwAyBp6QjzZB9ZvbOUYhiNWTelXynC/+Sm3wTdUOPU7ryXF9FBFOM/PcAM4jlquSyc6R1sS4Sbk5P/A+E9N1Jp02Eo5GyS+SGW0nK6ViurWbFsRgIF1UJp4cm/tsM0jw3cs60bYRspt8mla7dGWbfsOnNizxNypEWKzQdLaSiINGhDaWF5zihmiWhQnNnX4hoXfRel6FKXBtguDcgrtcbxe6EPH2jYHSCKlidGmAV+7tv/4qTE2/cjh8fAk56eJ1M8Mi9bLOw6Jzvadtg4+6AwCyb5rO/JT2hKNWnWwto4ttLE415kbDK8GUuqnbVFmj5ot6m7TZ7OVbdlx1Pn3lZJEP9McbV5zmLVhiZpJ4siafzYEkrMecRCEFnb/BdUp8ZBg73NeAAAAGmZjVEwAAAANAAAANgAAADMAAAAGAAAABAABAAoAAMbKAPQAAAS7ZmRBVAAAAA542s2WZZRVVRTH76l7z+1493VOd3c3DDFDDgzd3d1DDamAo4hgF47dHaCY2K0odiMmKijqcj2HL+rc95hv7i/3rnPX7/732Wed/d8M838IA4ajpxRkWUpZtofcSLYr+B5xMjvKsNvdboO39YBCPBvoeomUZfZ/sVFdKrB7sQYLjJW7nucwllh29vbsf4N2xNggF47uoIbtDQ3dqsmIjwEYY4A5xJ1dkjnoXIx37AQYOEfvEgWQNMboHvtnnIdBbq/eGIiqqnYIaiPAQS568TkMhLw8DATsOd/lUj0YAAyiUhcAnBeTh3f3cYJkTcu/UAAAACEnmhYQ9vC61FdKGSsGgQAwtnEQg3FRsPEAxEgXFWh7J+zTL8Zi8JJLJUnrV5jD9Rt/WSQxDAq0/ggRAiGCl0+ceIVLjZWvtBXFmioXAbuqCTXHmo2Npql61KuvsU+KVa8tTk3ZT1QzAjaGqJ60dFeay7zOTEub3Hm9+wZJiuubeiOKjbXG0BQ1TVU9drcs292yW7Y7SvLNgCbpdk3XrTHDY3qm2mWHyxvv8npdrmbTRLKhkZt0g9iQZY7T1Jvt0x2hkNcbH5qhKMm3eF1maow2oLhA6hOhkPHx8kyHOStZGTiwdMattym3l5Q095F6ld3Rv1yTLS5neG8VDscsRVFm33nXnDmVlXffAwZ60b39pbjCmPvOUNu74xKmukKKoswVhKqqqqp5GcB5v9clO4MZ8y1bAcPABdMqQiGlWsAifmDhgw89jAUBPKIkH2hC+ZZNhePMRQcrQsqjj4HMzEx86PGFYNITmXFPzlaS3U8t8iCLA+CeTl+8ZKysKM8sPfzsc5lYaHp+/gsvLn3p5epXXk1PX/watOzfS5bZK5Tq10UgiAIGWWL41rxRWloz7s10e4TWR2oHvfV2deWRwe9kCcvfXY7BiiFH51UqBnLIkdrqe/nE9r78wYeDB4tg5cqhgigOGVoa+AgYjlXE0i1a+GEzRRFnrS4hAhY+HorF3AwY714DRICG8T6rDHl+GMKgDSSQkVKxtBYan+jF5NPpnwVEkfuc5TlLb/Kv65e0Ju6LjC+lFC1lQmqqViDq678qSgoO4lkKLeVYdkMGqS1zguHo2NcpG229e2NxgCM+63hEqyPtLLuOwKRvxLlA/HZA3XfLyr8HAJY52vnJJEIpKZu4KaG+DhEn+GHFjyd+0sptpD6hbjOlP0cwXkQp5X9JqE9AGACQNfykdKovrN/cyrMsTywN8lfK8r/5Kb/JN1w8/bugJ8X00iS4wM/yg3ieWu/NIAZPWxLhFuQU/sD4T13SmwzYSnkGEl/E/lpON8hFdet3rA7AwEYoTz61r3bE1tHhL9a9JFxMym/x6XrtsZYd+w+e3LvM0aETwjCQtLaSiAMJhAwn6E4pQ9KK4qSmTt+I8M8obUfRbKdNHJJTaIsTjEIfOr5qa4AkUpoYdULxtekHTpwexxhHj0yEp3g/TaR+dkRUj+s8LDnbOphOIegMAtm2eyfyU9oSFVt7qLaOK2Q4nOvMDYZ3BCn101XRBqKabdoeh49hyrbtOub8e6Uk0c82R53u7I7asEjNFGl0zZlzgeTsRy8EoVXV/wIJxfLaoJAwjgAAABpmY1RMAAAADwAAACEAAAAzAAAADwAAAAYAAQAKAACe8kzwAAAElGZkQVQAAAAQeNqtlWV0HVUQx/fa7l2Xt7vPJe7JibvnNKkk1bSpu7t7aqkdaEuhlBa3EtxdWiha3KFQ3EvRAi0UOJzNS08f0PCJ+bJ7dn8zc+femf9lmP/dDOjYfwCQZSll2Z6REWzU+J4QmR1pWJbXa/CuswOIZ0PRl57SIH5k1Bf2EIJBrBx9ntPjQi3EuCDnWE8xZMTHAYwxwBz6N5SLzsV423aAgXvUDlEAKaONfxDnYZDXqxEDUVXVnYLaBHD472E4DIT8fAwE7Dvf41F9GAAMYoELAM6Py8e7ertBqqYVXCgAAICQGxMBCLt5XeojpY0Rw0AAGLs4iMHYM8Q4AOKkiwq1PeP36hdjMXzJpZKk9S3K5fqOu6w7BAaFWj+ECIEQwcsnTLjCo8bLV7qK402VixJXNaOWeLOpyTRVn3r1NdbEePXakvS0fUQ1o8RoovoyMj0ZHvM6MyNjUuf13hskKaFP+o0oPr6LQJPVDFX1WV5ZtryyV7bs0gIzpEm6pel6F2H4TN8US7Y9/kSP3+/xtJgmkg2N3KQbxIWcJFPVm61pdiTi9ydGpitK6i1+j5kep/UvKZR6R0tJTJRn2ObMVGXAgLLpt96m3F5a2tJb6lV+R78KrbshKm17pqIos+68a/bsqqq77wED/OjeflJCUdx93TuWNMUTURRljiBUV1dXz80C7vv9HtkdzprXPQLzp1ZGIkqNgEX8wIIHH3oYCwJ4REnd34wKnIblOHPhgcqI8uhjIDs7Gx98fAGY+ER2wpOzlFTvUwt9iGO4pzMXLR4jK8ozSw49+1w2Fpqfn/fCi0teernmlVczMxe9Bp1BXLzUqlRqXheBIAoY5IjO0b9RVlY79s1MKzoXpG7gW2/XVB0e9E6OsOzdZRgsH3xkbpViIFvu7uD3CojrffmDDwcNEsGKFUMEURw8pCz0ETDslcSppJUfOkMUcc6qUiJg4eMhWMzLgone1UAEaCgfYBjC80MRBu0giYyQSqQ10PhELyGfTvssJIrc5yzPOYIQXNs3ZXXCF1lfSmla2vj0dK1Q1Nd9VZwSHsizFDpBWHZ9Fqkrd4Nh6OjXaRtcjY1Y7G8n5hw7LSWkg2XXEpjyjTgHiN/2r/9uacX3AMByu4OfRKLFUDZ5Y1JDPSJu8MPyH4//pFW4SENS/SZKf44eC6KU8r8kNSQhDADIGXZCOtkHNmxq41mWJ45Q/EpZ/rcg5TcGhomnfhf0lLhemgTnB1l+IM/TrnUYxOBpazLcjNzCHxj/qUt6swHbKM9AEjg9UhV0vVxcv27bqhAMbYDypJN764ZvGeX86epTpxzKbw7oet3R1m37DpzYs9TeqRPCMJC0tZHTQgohwwm6W8qStOIEqbkzMNzxo7QDxQhAuzg4t8iVIBhFAXRs5ZYQSaY0OVYVA+36/uOnxjLGkcMT4Ek+SJNpkB0eqyGdhyR3+06mUwi7w0B27dqOgpS2xhJrDtbVc0UMh/PceWEnO6Q0SFfGaGvtVm23HWCY8q07jrq7vpQmB9mW2HvBsusc19rJ0qja7k2A5KyyiiCMLfEvr+Ds1AFX5bUAAAAaZmNUTAAAABEAAAAqAAAAMwAAAAYAAAAIAAEACgAA83YlFAAABKhmZEFUAAAAEnjavZVndBRVFMf3tZk3vezMbC/pPSG99xwSSgIkBEJvofdeAqE3FRBFBHvD2HsvoFixd0Wxd8SKCop6PGv8wG4W4ifvl5nz5nf+77079/6vzfZ/hg5D8V9IyDCUMkwk26cnOZLpDi6c7XNOD1ZiRumm6XLpnL0XVcQx/u4XprfTIm5Utxq093YnxEjdz3N7v7+JbHbIhqJXVQlxMQBjDDCLzkJno/Mw3rYdYOAYvUPgQdIY/Uzo+Rjk9K3HQFAUZSevNAAcOIMwiwGfm4sBj90XOJ2KGwOAQVTyQoBzY3Lxrn4OkKyqeRfxAADAZ0fTBPxuThP7iyljhQDgAcZ2FmIwLgo6HoAY8eJ8dc+EvdolWAhcepkoqgMKstkB4y+PFMUgXx2IECEQInjFxIlXOpVY6Sp7YayhsBHo1Y2oKdZoaDAMxa1cc605KVa5rig1ZR9RjAh0DFHcaenONKdxvZGW1t51g+tGUYzrn3oTio0NR9FkJU1R3KZLkkyX5JJMqzjP8KuiZqqaFo7qbsM9xZQspyfe6fE4nU2GgSRdJTdrOrGjsP2nKreY06xg0OOJD06X5eRbPU4jNUYdVJQv9otIQHy8NMMyZibLgweXTL/tdvmO4uKmfmLf0jsHlqlSREmVW9ZMWZZn3XX37NkVFffcCwZ70H0DxbiCmPsjf0HCFGdQluU5PF9ZWVk5NwM4HvA4JUcgY15kR8+fWh4MylU8FvCDCx56+BHM8+BROXl/I8oLazKWNRYeKA/Kjz0OMjMz8cEnFoBJT2bGPTVLTnY9vdB9eo2zz6QvWjxWkuVnlxx67vlMzDe+MO/Fl5a8/ErVq6+lpy96HYZ5z+KlZrlc9YYAeIHHIEsIVeCbJSXV495KNyPanNQMefudqorDze9m8cveW4bB8pYjcytkHVlSZPu9n0fsH0gfftTcLIAVK4bygtAytMT/MdCtDhJ2/1Zu2AxBwFkriwmP+U+GYiEnA8a7VgEBoGGc9/TdOW4YwqATJJCRYpG4GuqfakXks2mf+wWB/YLh2DCf9K0ZkLQq7suMr8QUNWVCaqqaL2hrvy5MCgzhGArDZBlmXQapKXWA4ejoNynr7fX1WBhkxWcd62G1ZAPDrCEw6VthDhC+G1T7/dKyHwCApdYGrp1EpIAyiRsT6moRcYAfl/90/Ge1zE7qEmo3UfpLRAkgSin3a0JdAsIAgKzhJ8ST/WHdpjaOYTgS5p+/UYb73Ue5jd7hwqk/eC0ppq8qwvk+hhvCcTT8rDrROdqaCDcjB/8nxn9potaowzbK2SDx9vCMMrpOKqxdu22lH/rXQ6n95N6aEVtGh76E91YoCZTb7NW0mqOt2/YdOLFnqbVTI8Rmg6StjfQYWBDaWF5ziBmiWhgnNnZ5R4QEKN2Aotlhp9CSXWCP4/UCLzrWscVPEilNjDprvJ3a/uOnxtn0I4cnwpOcjyZSHzMiqsd2HRIdnTttXXzAEQCSfdd25KO0NSq6+mBNLVtgY3GOIycQOiGk1Ec7os2w6q3qbstrs5Vu3XHU8c9KcaKPaYo6tU2rJiRWPVkcXf1vDiE5+/hCEJ6eob8BJFnuHlEAlbIAAAAaZmNUTAAAABMAAAAhAAAAMgAAAA8AAAAJAAEACgAA0NaDCAAABJNmZEFUAAAAFHjalVVllBZVGJ5bM3c6vpn5OrZ792x376F3yYWlu7t7qaWOAqKIYBeu3R2gmNitKHYjJioo6vHMfsvhQ/l++PyZOTPP+7z3vfd9n8swZ8GADpj4gCxLKcvGp4xgo+DjUWR2pGFZXq/Bu85NQDwbir7ES4P4kdFYGEeCQawcfZ4Xd6EWYlyQcxBPQ0Z8AsAYA8yh/5Ly0fkYb9sOMHCP2iEKIG208S/GBRgU9OiJgaiq6k5B7QVw+GwZDgOhsBADAfsu9HhUHwYAg1jCRQAXJhTiXb3dIF3Tii4WAABAyI9RAMJuXpf6SBljxDAQAMYuDmIw9gxjHAAJ0iXF2p7xe/VLsRi+7HJJ0vqW5HN9x13RLYFBsdYPIUIgRPDKCROu8qiJ8tWu0kRT5aKMa5pRS6LZq5dpqj712uusiYnq9WWZGfuIakYZo4nqy8r2ZHnMG8ysrEmdN3pvkqSkPpk3o8TELgaarGapqs/yyrLllb2yZZcXmSFN0i1N17sYhs/0TbFk2+NP9vj9Hk+LaSLZ0MgtukFcyEkyVb3VmmZHIn5/cmS6oqTf5veYmQla/7JiqXe0lORkeYZtzkxXBgyomH77Hcqd5eUtvaUelXf1q9K6G6LatmcqijLr7ntmz66pufc+MMCP7u8nJZUkPNC9YylTPBFFUeYIQm1tbe3cHOB+0O+R3eGced0jMH9qdSSi1AlYxA8tePiRR7EggMeU9P3NqMhpWI4zFx6ojiiPPwFyc3PxwScXgIlP5SY9PUtJ9z6z0Ic4hns2e9HiMbKiPLfk0PMv5GKh+cV5L7285JVX6157PTt70RvQGcTFS61qpe5NEQiigEGe6Bz9WxUV9WPfzraic0EaBr7zbl3N4UHv5QnL3l+GwfLBR+bWKAay5e4O/qCIuD6UP/p40CARrFgxRBDFwUMqQp8Aw15JnEpa+aEzRBHnrSonAhY+HYLFghyY7F0NRICG8gGGITw/FGHQDlLICKlMWgONz/Qy8vm0L0KiyH3J8pxjCMG1fdNWJ32V87WUoWWMz8zUikV93TelaeGBPEuhI8Ky63NIQ6UbDENHv83Y4OrZE4v97eS8Y6ethHSw7FoC074T5wDx+/6NPyyt+hEAWGl38JNItBjKpm5MaWpExA1+Wv7z8V+0KhdpSmncROmv0WNBlFL+t5SmFIQBAHnDTkgn+8CmTW08y/LEMYrfKcv/EaT8xsAw8dSfgp6W0EOT4Pwgyw/kedq1DoMYPG1NhZuRW/gL4791SW82YBvlGUgCp0eqiq6XSxvXbVsVgqENUJ50cm/D8C2jnD9dfeqUQ/nNAV1vONq6bd+BE3uW2jt1QhgGkrY2ctpIIWQ4QXdLOZJWmiQ1dwaGO3GUdqAYA2gXB+eXuJIEoySAjq3cEiKplKbGumKgXd9//NRYxjhyeAI8yQdpKg2yw2M9pPOQ5G7fyXQKYXcYyK5d21GQ0tZYxpqDDY1cCcPhAndB2MkOKQ3SlTHeWr9V220HGKZy646j7q4v5alBtiX2XrDsBie0frI0qr57EyA5p60iCBHzf/APJaTs1KJkkbIAAAAaZmNUTAAAABUAAAAFAAAABQAAADcAAAALAAEACgAAoGCfPwAAABdmZEFUAAAAFnjaY2CAAlcw0eUKZ4MAABhgAZ9Rnb19AAAAGmZjVEwAAAAXAAAAKQAAADIAAAAHAAAACAABAAoAAMWf1e8AAASbZmRBVAAAABh42p2VVZAcVRSG+1r3bZfp7nFZ991ad9+K70Y32bi7u2/cCpIQCCHBLSzuLgkEDe4QCO4haIAEAhQ1bB5mhkmmivPSXd1f/+ee2/f8h2HihgHDwSQOyLKUsmxidATbHXwiVGZHGpbldhu849wg4tlA902i9Igf2a0FE0gyiJW7r+clLMhCjANy4UikKSM+CWCMAebQ2eFCdD7G23cADJyjdooCyBhtnIW8AIOiHj0xEFVV3SWovQAOxpflMBCKizEQsOdCl0v1YAAwiAdeBHBxUjHe3dsJMjWt5GIBAACEwjiKQNjD61IfKWuMGAQCwNjBQQzG/pccB0CSdEmptnf8Pv1SLAYvu1yStL5lhVzfcVfESGJQqvVDiBAIEbxywoSrXGqyfLWjPNlUuWjymlbUlmz26mWaqke99jprYrJ6fUV21n6imtHkaKJ6cnJdOS7zBjMnZ1LXje6bJCmlT/bNKDk5ikST1RxV9VhuWbbcslu27MoSM6BJuqXpehRpeEzPFEu2Xd5Ul9frcrWZJpINjdyiG8SBIpNPVW+1ptmhkNebGpquKJm3eV1mdpLWv6JU6h1demqqPMM2Z2YqAwZUTb/9DuXOysq23lKP6rv61Why9CGqte2ZiqLMuvue2bPr6u69Dwzwovv7SSllSQ/E7HzaFFdIUZQ5glBfX18/Nw84H/S6ZGcwb15M686fWhsKKQ0CFvFDCx5+5FEsCOAxJfNAKyqJbCiOMxcerA0pjz8B8vPz8aEnF4CJT+WnPD1LyXQ/s9ATcaS5Z3MXLR4jK8pzSw4//0I+FlpfnPfSy0teebXhtddzcxe9ASMNZvFSq1ZpeFMEgihgUCCGj9xbVVWNY9/OtaL7mTQNfOfdhrojg94rEJa9vwyD5YOPzq1TDGTLMZ32QQlxfCh/9PGgQSJYsWKIIIqDh1QFPgGGvZJEVt7OD50hirhgVSURsPDpECwW5cFU92ogAjSU90Wk5vmhCINOkEZGSBXSGmh8pleQz6d9ERBF7kuW5yKN0L+2b8bqlK/yvpaytKzx2dlaqaiv+6Y8IziQZymMFGXZ9XmkqdoJhqFj32ZtcPTsicX+dmrB8VgrJRtZdi2BGd+Jc4D4ff/mH5bW/AgArLY38pNIdPGUTd+U1tKMiBP8tPznE79oNQ7Skta8mdJfo387opTyv6W1pCEMACgYdlI61Qe2bO7gWZYnkQb5O2X5P/yU3+QbJp7+U9AzknpoEpzvZ/mBPE+j1mkQg6ft6XALcgp/Yfy3LumtBuygPAOJL9Yaauh6ubx53fZVARjYAOVJp/Y1Dd86Kvwmqo/C5VN+i0/Xm461b99/8OTepfYunRCGgaSjg8QOIggZTtCdUp6kladIrV2+4eHvKd2I4hhepzi4sMyRIhhlPnR85dYASac0Pd4U8XXqB06cHssYR49MgKd4P02nfnZ4PA/tOiw5O3cxXULQGQSyY/cO5Ke0PR655lBTM1fGcLjIWRQMrw5S6qcr48ymxm3aHtvHMNXbdh5z/vukMt3PtsWbw5bdFJZqnCyNajyzeZCccywhCBHzf+Ifxzvs1EYPB+wAAAAaZmNUTAAAABkAAAAoAAAAMwAAAA8AAAAGAAEACgAArAklGwAABJ1mZEFUAAAAGnjavZVncBVVFMf3tt27vbzdfb2k92TSe88ACSTUQOi9995Db6OAKCLYG8beewHFir0rir0jVlRQ1HGeYYb3kif55vmyO7u//Z977t7zPwwTFQYMB9NjQJallGV7JEewncH3QMrsSMOy3G6Dd5yTQzwb6LzpITfiR3YqwXMLMoiVO6/n9VSLhRgH5MLRg6KM+DiAMQaYQ//J5qLzMd6+A2DgHLVTFEDKaCM2eAEGeb16YyCqqrpLUPsAHIwpymEg5OdjIGDPhS6X6sEAYBCDuwjg/Lh8vLvRCVI1reBiAQAAhNzuekDYw+tSk5Q2RgwCAWDs4CAGY7uB4wCIky4p1PaO36dfisXgZZdLkta3KJfrO+6KaEEMCrV+CBECIYJXTphwlUuNl692FMebKhcFXtOMWuLNPn1MU/Wo115nTYxXry9JT9tPVDMKHE1UT0amK8Nl3mBmZEzquNF9kyQlNKXfjOLjI0E0Wc1QVY/llmXLLbtlyy4tMAOapFuarkeChsf0TLFk2+VNdHm9LleLaSLZ0MgtukEcKCLzVPVWa5odCnm9iaHpipJ6m9dlpsdp/UsKpcaoohMT5Rm2OTNVGTCgbPrtdyh3lpa2NEq9yu/qV6HJUcem0rZnKooy6+57Zs+uqrr3PjDAi+7vJyUUxT0QveFJU1whRVHmCEJ1dXX13CzgfNDrkp3BrHnRPTp/amUopNQIWMQPLXj4kUexIIDHlNQDzaggonk4zlx4sDKkPP4EyM7OxoeeXAAmPpWd8PQsJdX9zELP2RPMPZu5aPEYWVGeW3L4+ReysdD84ryXXl7yyqs1r72embnoDRjhIouXWpVKzZsiEEQBgxwxfMbeKiurHft2phXVuKRu4Dvv1lQdGfRejrDs/WUYLB98dG6VYiBbjm6qDwqI40P5o48HDRLBihVDBFEcPKQs8Akw7JUkouZWfugMUcQ5q0qJgIVPh2AxLwsmulcDEaChvO9sXp4fijBoB0lkhFQirYHGZ3oJ+XzaFwFR5L5keS7C6fxr+6asTvgq62spTUsbn56uFYr6um+KU4IDeZbCCEmWXZ9F6sqdYBg69m3aBkfv3ljsbyfmHO9ilWQjy64lMOU7cQ4Qv+9f/8PSih8BgOX2Rn4SiSqbssmbkhrqEXGCn5b/fOIXrcJBGpLqN1P6a9SvRpRS/rekhiSEAQA5w05Kp5pgw+Y2nmV5EuGAv1OW/8NP+U2+YeLpPwU9Ja6XJsH5fpYfyPM0co0GMXjamgy3IKfwF8Z/65LebMA2yjOQ+Lo4QAVdLxfXr9u+KgADG6A86dS+uuFbR4XfRPZMuHDKb/Hpet2x1u37D57cu9TepRPCMJC0tZEuAwZChhN0p5QlacUJUnOHb3j4c0o3ou6W1i4Ozi1yJAhGkQ8dX7k1QJIpTY4xH3zt+oETp8cyxtEjE+Ap3k+TqZ8dHsMjOw5LzvZdTIcQdAaB7Ni9A/kpbY0BrjlUV88VMRzOc+YFwyuDlPrpyu4zp3abtsf2MUz5tp3HnP8+KU32sy0xJqtl14WFaidLo2rP7Bok5xo3CELE/A/xD/1X7NSNUYrxAAAAGmZjVEwAAAAbAAAAIQAAADIAAAAPAAAABQABAAoAABfPqloAAASTZmRBVAAAABx42pVVZZQWVRieWzN3Or6Z+Tq2e/dsd++hd8mFpbu7e6mljgKiiGAXrt0doJjYrSh2IyYqKOrxzH7L4UP5fvj8mTkzz/u89733fZ/LMGfBgA6Y+IAsSynLxqeMYKPg41FkdqRhWV6vwbvOTUA8G4q+xEuD+JHRWBhHgkGsHH2eF3ehFmJckHMQT0NGfALAGAPMof+S8tH5GG/bDjBwj9ohCiBttPEvxgUYFPToiYGoqupOQe0FcPhsGQ4DobAQAwH7LvR4VB8GAINYwkUAFyYU4l293SBd04ouFgAAQMiPUQDCbl6X+kgZY8QwEADGLg5iMPYMYxwACdIlxdqe8Xv1S7EYvuxySdL6luRzfcdd0S2BQbHWDyFCIETwygkTrvKoifLVrtJEU+WijGuaUUui2auXaao+9drrrImJ6vVlmRn7iGpGGaOJ6svK9mR5zBvMrKxJnTd6b5KkpD6ZN6PExC4GmqxmqarP8sqy5ZW9smWXF5khTdItTde7GIbP9E2xZNvjT/b4/R5Pi2ki2dDILbpBXMhJMlW91ZpmRyJ+f3JkuqKk3+b3mJkJWv+yYql3tJTkZHmGbc5MVwYMqJh++x3KneXlLb2lHpV39avSuhui2rZnKooy6+57Zs+uqbn3PjDAj+7vJyWVJDzQvWMpUzwRRVHmCEJtbW3t3BzgftDvkd3hnHndIzB/anUkotQJWMQPLXj4kUexIIDHlPT9zajIaViOMxceqI4ojz8BcnNz8cEnF4CJT+UmPT1LSfc+s9CHOIZ7NnvR4jGyojy35NDzL+RiofnFeS+9vOSVV+teez07e9Eb0BnExUutaqXuTREIooBBnugc/VsVFfVj3862onNBGga+825dzeFB7+UJy95fhsHywUfm1igGsuXuDv6giLg+lD/6eNAgEaxYMUQQxcFDKkKfAMNeSZxKWvmhM0QR560qJwIWPh2CxYIcmOxdDUSAhvIBhiE8PxRh0A5SyAipTFoDjc/0MvL5tC9Cosh9yfKcYwjBtX3TVid9lfO1lKFljM/M1IpFfd03pWnhgTxLoSPCsutzSEOlGwxDR7/N2ODq2ROL/e3kvGOnrYR0sOxaAtO+E+cA8fv+jT8srfoRAFhpd/CTSLQYyqZuTGlqRMQNflr+8/FftCoXaUpp3ETpr9FjQZRS/reUphSEAQB5w05IJ/vApk1tPMvyxDGK3ynL/xGk/MbAMPHUn4KeltBDk+D8IMsP5HnatQ6DGDxtTYWbkVv4C+O/dUlvNmAb5RlIAqdHqoqul0sb121bFYKhDVCedHJvw/Ato5w/XX3qlEP5zQFdbzjaum3fgRN7lto7dUIYBpK2NnLaSCFkOEF3SzmSVpokNXcGhjtxlHagGANoFwfnl7iSBKMkgI6t3BIiqZSmxrpioF3ff/zUWMY4cngCPMkHaSoNssNjPaTzkORu38l0CmF3GMiuXdtRkNLWWMaagw2NXAnD4QJ3QdjJDikN0pUx3lq/VdttBximcuuOo+6uL+WpQbYl9l6w7AYntH6yNKq+exMgOaetIggR83/wDyWk7NQb0wTIAAAAGmZjVEwAAAAdAAAAIQAAADIAAAAPAAAABQABAAoAAPoF2CAAAASUZmRBVAAAAB542pWVd3AVVRSH97bdu7283X29pPdk0nvPkFASaiD03nvvoYU2Cogigr1h7L0XUKzYu6LYO2JFBUUdZ/PC8FTijOef3dn9zjn33HvO7zLM/zQDOvYfAGRZSlm2Z2QEGzW+J0RmRxqW5fUavOvsAOLZUPSlpzSIHxn1hT2EYBArR5/n9LhQCzEuyDnWUwwZ8XEAYwwwh/4N5aJzMd62HWDgHrVDFEDKaOMfxHkY5PVqxEBUVXWnoDYBHP57GA4DIT8fAwH7zvd4VB8GAINY4AKA8+Py8a7ebpCqaQUXCgAAIOTGRADCbl6X+khpY8QwEADGLg5iMPYMMQ6AOOmiQm3P+L36xVgMX3KpJGl9i3K5vuMu6w6BQaHWDyFCIETw8gkTrvCo8fKVruJ4U+WixFXNqCXebGoyTdWnXn2NNTFevbYkPW0fUc0oMZqovoxMT4bHvM7MyJjUeb33BklK6JN+I4qP7yLQZDVDVX2WV5Ytr+yVLbu0wAxpkm5put5FGD7TN8WSbY8/0eP3ezwtpolkQyM36QZxISfJVPVma5odifj9iZHpipJ6i99jpsdp/UsKpd7RUhIT5Rm2OTNVGTCgbPqttym3l5a29JZ6ld/Rr0LrbohK256pKMqsO++aPbuq6u57wAA/ureflFAUd1/3jiVN8UQURZkjCNXV1dVzs4D7fr9Hdoez5nWPwPyplZGIUiNgET+w4MGHHsaCAB5RUvc3owKnYTnOXHigMqI8+hjIzs7GBx9fACY+kZ3w5Cwl1fvUQh/iGO7pzEWLx8iK8sySQ88+l42F5ufnvfDikpdernnl1czMRa9BZxAXL7UqlZrXRSCIAgY5onP0b5SV1Y59M9OKzgWpG/jW2zVVhwe9kyMse3cZBssHH5lbpRjIlrs7+L0C4npf/uDDQYNEsGLFEEEUBw8pC30EDHslcSpp5YfOEEWcs6qUCFj4eAgW87Jgonc1EAEaygcYhvD8UIRBO0giI6QSaQ00PtFLyKfTPguJIvc5y3OOIATX9k1ZnfBF1pdSmpY2Pj1dKxT1dV8Vp4QH8iyFThCWXZ9F6srdYBg6+nXaBldjIxb724k5x05LCelg2bUEpnwjzgHit/3rv1ta8T0AsNzu4CeRaDGUTd6Y1FCPiBv8sPzH4z9pFS7SkFS/idKfo8eCKKX8L0kNSQgDAHKGnZBO9oENm9p4luWJIxS/Upb/LUj5jYFh4qnfBT0lrpcmwflBlh/I87RrHQYxeNqaDDcjt/AHxn/qkt5swDbKM5AETo9UBV0vF9ev27YqBEMboDzp5N664VtGOX+6+tQph/KbA7ped7R1274DJ/YstXfqhDAMJG1t5LSQQshwgu6WsiStOEFq7gwMd/wo7UAxAtAuDs4tciUIRlEAHVu5JUSSKU2OVcVAu77/+KmxjHHk8AR4kg/SZBpkh8dqSOchyd2+k+kUwu4wkF27tqMgpa2xxJqDdfVcEcPhPHde2MkOKQ3SlTHaWrtV220HGKZ8646j7q4vpclBtiX2XrDsOse1drI0qrZ7EyA5q6wiCGNL/AuvvuzU2TYjLAAAABpmY1RMAAAAHwAAACwAAAAzAAAADwAAAAYAAQAKAACoq1qDAAAEnWZkQVQAAAAgeNq9lmWUFmUUx+epmWc63pl5O7Z792x37wF2YZdcWLq7u5euo4AoItiFa3cHKCZ2K4rdiIkKino8r8sX3pD95P0yc2Z+53/u3Ln3fx+G+Z/CgOHoGQtZllKW7RE9gu0Ovge0zI40LMvtNnjHOVnEs4Humx7kgfiR3Yrw3MIMYuXu63k9+T4LMQ7IhaMHyjLiEwDGGGAO/Sefj87HePsOgIFz1E5RAGmjjfjwBRgU9OqNgaiq6i5B7QNwMK44h4FQWIiBgD0XulyqBwOAQRz2IoALEwrx7mYnSNe0oosFAAAQ8mPrAmEPr0stUsYYMQgEgLGDgxiMjQmPAyBBuqRY2zt+n34pFoOXXS5JWt+SfK7vuCuihTEo1vohRAiECF45YcJVLjVRvtpRmmiqXBR8TStqSzT79DFN1aNee501MVG9viwzYz9RzSh4NFE9WdmuLJd5g5mVNanrRvdNkpTUknkzSkyMhNFkNUtVPZZbli237JYtu7zIDGiSbmm6HgkbHtMzxZJtlzfZ5fW6XG2miWRDI7foBnGgiCymqrda0+xQyOtNDk1XlPTbvC4zM0HrX1YsNUcVIzlZnmGbM9OVAQMqpt9+h3JneXlbs9Sr8q5+VZoc1W7Vtj1TUZRZd98ze3ZNzb33gQFedH8/Kakk4YHon5IyxRVSFGWOINTW1tbOzQHOB70u2RnMmRc9//OnVodCSp2ARfzQgocfeRQLAnhMST/QiooihpHjzIUHq0PK40+A3NxcfOjJBWDiU7lJT89S0t3PLPScPQXcs9mLFo+RFeW5JYeffyEXC60vznvp5SWvvFr32uvZ2YvegBGOtXipVa3UvSkCQRQwyBPD/flWRUX92LezrShTIA0D33m3rubIoPfyhGXvL8Ng+eCjc2sUA9ly9KB+UEQcH8offTxokAhWrBgiiOLgIRWBT4BhryQRtWjnh84QRZy3qpwIWPh0CBYLcmCyezUQARrK+87OgeeHIgw6QQoZIZVJa6DxmV5GPp/2RUAUuS9ZnotwWf/avmmrk77K+VrK0DLGZ2ZqxaK+7pvStOBAnqUwQppl1+eQhkonGIaOfZuxwdG7Nxb728l5x2NYNdnIsmsJTPtOnAPE7/s3/rC06kcAYKW9kZ9EospB2dRNKU2NiDjBT8t/PvGLVuUgTSmNmyn9Nao1EKWU/y2lKQVhAEDesJPSqRbYtLmDZ1meRLjv75Tl//BTfpNvmHj6T0FPS+ilSXC+n+UH8jyNzNkgBk/bU+EW5BT+wvhvXdJbDdhBeQYSXwyXqaLr5dLGddtXBWBgA5QnndrXMHzrqPCbyBkMF4TyW3y63nCsffv+gyf3LrV36YQwDCQdHSTGAoSQ4QTdKeVIWmmS1NrlGx6WoHQjim2lneLg/BJHkmCU+NDxlVsDJJXS1Dh7y9epHzhxeixjHD0yAZ7i/TSV+tnhcTy667Dk7NzFdAlBZxDIjt07kJ/S9jjwmkMNjVwJw+ECZ0EwnCmk1E9Xxt6J9du0PbaPYSq37Tzm/PdJeaqfbYtzIrDshrBg/WRpVP2ZikJyrnWIIIxTr38A7iTs1BPEyzUAAAAaZmNUTAAAACEAAAAhAAAAMgAAAA8AAAAIAAMACgAA4mCC4QAABJRmZEFUAAAAInjalZV3cBVVFIf3tt27vbzdfb2k92TSe8+QUBJqIPTee++hhTYKiCKCvWHsvRdQrNi7otg7YkUFRR1n88LwVOKM55/d2f3OOffce87vMsz/NAM69h8AZFlKWbZnZAQbNb4nRGZHGpbl9Rq86+wA4tlQ9KWnNIgfGfWFPYRgECtHn+f0uFALMS7IOdZTDBnxcQBjDDCH/g3lonMx3rYdYOAetUMUQMpo4x/EeRjk9WrEQFRVdaegNgEc/nsYDgMhPx8DAfvO93hUHwYAg1jgAoDz4/Lxrt5ukKppBRcKAAAg5MZEAMJuXpf6SGljxDAQAMYuDmIw9gwxDoA46aJCbc/4vfrFWAxfcqkkaX2Lcrm+4y7rDoFBodYPIUIgRPDyCROu8Kjx8pWu4nhT5aLEVc2oJd5sajJN1adefY01MV69tiQ9bR9RzSgxmqi+jExPhse8zszImNR5vfcGSUrok34jio/vItBkNUNVfZZXli2v7JUtu7TADGmSbmm63kUYPtM3xZJtjz/R4/d7PC2miWRDIzfpBnEhJ8lU9WZrmh2J+P2JkemKknqL32Omx2n9Swql3tFSEhPlGbY5M1UZMKBs+q23KbeXlrb0lnqV39GvQutuiErbnqkoyqw775o9u6rq7nvAAD+6t5+UUBR3X/eOJU3xRBRFmSMI1dXV1XOzgPt+v0d2h7PmdY/A/KmVkYhSI2ARP7DgwYcexoIAHlFS9zejAqdhOc5ceKAyojz6GMjOzsYHH18AJj6RnfDkLCXV+9RCH+IY7unMRYvHyIryzJJDzz6XjYXm5+e98OKSl16ueeXVzMxFr0FnEBcvtSqVmtdFIIgCBjmic/RvlJXVjn0z04rOBakb+NbbNVWHB72TIyx7dxkGywcfmVulGMiWuzv4vQLiel/+4MNBg0SwYsUQQRQHDykLfQQMeyVxKmnlh84QRZyzqpQIWPh4CBbzsmCidzUQARrKBxiG8PxQhEE7SCIjpBJpDTQ+0UvIp9M+C4ki9znLc44gBNf2TVmd8EXWl1KaljY+PV0rFPV1XxWnhAfyLIVOEJZdn0Xqyt1gGDr6ddoGV2MjFvvbiTnHTksJ6WDZtQSmfCPOAeK3/eu/W1rxPQCw3O7gJ5FoMZRN3pjUUI+IG/yw/MfjP2kVLtKQVL+J0p+jx4IopfwvSQ1JCAMAcoadkE72gQ2b2niW5YkjFL9Slv8tSPmNgWHiqd8FPSWulybB+UGWH8jztGsdBjF42poMNyO38AfGf+qS3mzANsozkAROj1QFXS8X16/btioEQxugPOnk3rrhW0Y5f7r61CmH8psDul53tHXbvgMn9iy1d+qEMAwkbW3ktJBCyHCC7payJK04QWruDAx3/CjtQDEC0C4Ozi1yJQhGUQAdW7klRJIpTY5VxUC7vv/4qbGMceTwBHiSD9JkGmSHx2pI5yHJ3b6T6RTC7jCQXbu2oyClrbHEmoN19VwRw+E8d17YyQ4pDdKVMdpau1XbbQcYpnzrjqPuri+lyUG2JfZesOw6x7V2sjSqtnsTIDmrrCIIY0v8C6++7NTLR/VQAAAAAElFTkSuQmCC",
  "still": "data:image/png;base64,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"
});
// END GENERATED ASSISTANT PIXEL ASSETS
function installStyles() {
	if (typeof document === 'undefined' || document.querySelector('style[data-pp-ui]')) return;
	const style = document.createElement('style');
	style.dataset.ppUi = '';
	style.textContent = `
		[data-row-key^="session:sidechat:"], [data-conversation-session^="sidechat:"][data-conversation-content] { display: none !important; }
		.pp-launch.pp-side-trigger, .pp-wing-collapse {
			box-sizing: border-box; width: 36px; height: 36px; padding: 0; display: inline-grid; place-items: center;
			border-radius: 50%; corner-shape: round; border: .5px solid var(--dsw-alias-border-l2, rgba(127,127,127,.28));
			background: ${canvas}; color: var(--dsw-alias-label-primary, CanvasText); cursor: pointer;
		}
		.pp-side-trigger.pp-edge, .pp-wing-collapse { position: absolute; top: 50%; transform: translateY(-50%); z-index: 41; }
		.pp-side-trigger.pp-edge { right: 10px; }
		.pp-launch.pp-side-trigger:hover, .pp-wing-collapse:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-side-trigger[aria-disabled="true"] { opacity: .62; cursor: default; }
		.pp-wing-collapse:focus-visible { outline: 2px solid ${primary}; outline-offset: 2px; }
		.pp-wing-resize { position: absolute; top: 0; bottom: 0; width: 8px; z-index: 42; cursor: col-resize; background: transparent; touch-action: none; }
		.pp-wing-resize:hover, .pp-wing-resize:focus-visible { background: var(--dsw-alias-state-business-primary, ${primary}); opacity: .45; }
		.pp-wing-collapse[hidden], .pp-wing-resize[hidden] { display: none !important; }
		.pp-side-recovery:empty { display: none; }
		.pp-side-recovery-row { margin: 5px 0; padding: 6px; border: ${border}; border-radius: 8px; max-height: 160px; overflow: auto; }
		.pp-side-recovery-row p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 5px 0; }
		[data-pp-wing-layout='push'] > [data-side='right'] { right: var(--pp-wing-inset, 0px); }
		.pp-wing-bound { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0;
			font-size: 11px; line-height: 17px; }
		.pp-header > .pp-side-identity { display: grid; gap: 2px; min-width: 0; }
		.pp-side-title { display: flex; align-items: center; gap: 6px; min-width: 0; line-height: 22px; }
		.pp-side-title strong { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
		.pp-header .pp-readonly { color: var(--dsw-alias-label-secondary, currentColor); background: transparent; }
		.pp-header > .pp-side-controls { gap: 2px; align-self: flex-start; }
		.pp-side-gauge-trigger { font-size: 18px !important; }
		.pp-drawer .pp-tool-progress { margin-block-start: 5px; }
		.pp-side-title :is(.pp-readonly,.pp-compat) { flex: none; }
		@media (max-width: 480px) {
			.pp-header > .pp-side-controls .pp-icon { inline-size: 38px; block-size: 38px; }
			.pp-drawer .pp-quick { grid-template-columns: 1fr; }
			.pp-drawer .pp-quick button { min-height: 34px; }
			.pp-composer-bar > .pp-keyboard-hint { display: none; }
			.pp-composer-bar > small.pp-keyboard-hint:not([hidden]) + .pp-send { margin-inline-start: auto; }
		}
		.pp-dot-turn { box-sizing: border-box; width: min(calc(100% - 32px), var(--dsh-chat-content-width, 748px)); margin-inline: auto; font-size: 12px; color: var(--dsw-alias-label-secondary); }
		.pp-dot-turn > button { display: block; margin-inline-start: auto; border-radius: 7px; }
		.pp-dot-turn > button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-dot-turn:empty { display: none; }
		.pp-dot-turn button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; padding: 3px 6px; }
		[data-pp-dot-placeholder] { display: flex; justify-content: flex-end; opacity: .72; }
		.pp-dot-recovery { white-space: pre-wrap; overflow-wrap: anywhere; padding: 6px 8px; border: ${border}; border-radius: 10px; }
		.pp-dot-worker { font-size: 12px; padding: 6px 10px; color: var(--dsw-alias-label-secondary); background: ${layer}; border-radius: 10px; }
		.pp-dot-worker-line { display: flex; align-items: center; gap: 8px; }
		.pp-dot-worker-line span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pp-dot-worker button { border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-drawer { font: var(--dsh-content-font-size, 14px)/1.5 var(--dsw-font-family, system-ui); }
		.pp-drawer[hidden], .pp-drawer [hidden], .pp-launch[hidden] { display: none !important; }
		.pp-drawer:not([hidden]) { animation: pp-slide .2s ease-out; }
		@keyframes pp-slide { from { transform: translateX(100%); } }
		.pp-drawer.pp-side-motion { animation: none; }
		@media (prefers-reduced-motion: no-preference) {
			.pp-drawer.pp-side-motion {
				translate: 0; opacity: 1;
				transition: translate 180ms cubic-bezier(.2,.7,.2,1), opacity 180ms ease-out, display 180ms allow-discrete;
			}
			.pp-drawer.pp-side-motion[hidden] {
				translate: 100% 0; opacity: 0; pointer-events: none;
				transition-duration: 140ms;
			}
			@starting-style {
				.pp-drawer.pp-side-motion:not([hidden]) { translate: 100% 0; opacity: 0; }
			}
			.pp-edge.pp-rail-shift:not([hidden]) { animation: pp-rail-seat 100ms ease-out; }
			@keyframes pp-rail-seat { from { translate: -4px 0; } }
		}
		.pp-drawer button, .pp-launch { cursor: pointer; font: inherit; }
		.pp-icon-svg { width: 1.1em; height: 1.1em; flex: none; vertical-align: -.15em; }
		.pp-icon, .pp-send { display: inline-grid; place-items: center; }
		.pp-launch, .pp-pill, .pp-mode-segment > button { display: inline-flex; align-items: center; gap: 5px; }
		.pp-drawer button:disabled { opacity: .48; cursor: default; }
		.pp-drawer button:hover:not(:disabled), .pp-launch:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-drawer :focus-visible, .pp-launch:focus-visible, .pp-settings :focus-visible {
			outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 2px;
		}
		.pp-drawer :is(.pp-header,.pp-context-bar,.pp-gauge,.pp-tools,.pp-footer) { flex: 0 0 auto; }
		.pp-header { display: flex; align-items: center; gap: 6px; border-bottom: ${border}; justify-content: space-between; padding: 11px 14px 9px; white-space: nowrap; }
		.pp-header > div, .pp-context-bar, .pp-composer-bar { display: flex; align-items: center; gap: 6px; }
		.pp-header > div:last-child { flex: none; }
		.pp-title-mark { color: var(--dsw-alias-state-business-primary, ${primary}); }
		.pp-readonly { background: ${layer}; }
		.pp-context-bar { padding: 5px 12px; border-bottom: ${border}; background: ${layer}; }
		.pp-context-bar select, .pp-composer-bar select { flex: 1; min-width: 0; }
		.pp-ghost-select { font: inherit; font-size: 12px; padding: 3px 5px; border: 0; border-radius: 6px;
			background: transparent; color: inherit; cursor: pointer; text-overflow: ellipsis; }
		.pp-ghost-select:hover { background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-ghost-select :is(option,optgroup) { background-color: ${canvas}; }
		.pp-compat { background: var(--dsw-alias-state-warn-tertiary, rgba(217,119,6,.12)); }
		.pp-header .pp-readonly,.pp-header .pp-compat { border: 0; padding-inline: 5px; font-size: 10px; }
		.pp-icon { border: 0; background: transparent; color: inherit; padding: 0; width: 28px; height: 28px; border-radius: 8px; }
		.pp-gauge { margin: 8px 12px 0; padding: 8px 10px; background: ${layer}; border: ${border};
			border-radius: var(--dsw-radius-md, 12px); font-size: 11px; }
		.pp-gauge-toggle { font-family: ${mono} !important; font-variant-numeric: tabular-nums; }
		.pp-tools { align-self: flex-start; margin: 8px 14px 0; max-width: calc(100% - 28px); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
		.pp-log { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; min-height: 0; display: flex; flex-direction: column; gap: 17px; padding: 14px;
			scrollbar-width: thin; scrollbar-color: var(--dsh-scrollbar-thumb, rgba(127,127,127,.36)) transparent; }
		.pp-welcome { margin: auto 0; text-align: center; }
		.pp-welcome p { max-width: 30ch; margin: 10px auto 14px; }
		.pp-mark { display: inline-grid; place-items: center; width: 42px; height: 42px; border-radius: 14px; background: ${layer}; font-size: 20px; }
		.pp-quick { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 6px; padding: 0 6px; }
		.pp-quick button { border-radius: 10px; text-align: start; min-height: 38px; }
		.pp-quick button:last-child:nth-child(odd) { grid-column: 1 / -1; }
		.pp-chip[data-recent-error]::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-inline-end: 4px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary, #d97706); }
		.pp-user { align-self: flex-end; max-width: 87%; padding: 8px 12px; border-radius: var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 6px var(--dsw-radius-xl, 20px); background: var(--dsw-specific-bubble, var(--dsw-alias-interactive-bg-hover, ${layer})); white-space: pre-wrap; overflow-wrap: anywhere; }
		.pp-advisor { align-self: flex-start; box-sizing: border-box; max-width: 95%; padding: 8px 12px;
			border-radius: var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) var(--dsw-radius-xl, 20px) 6px;
			background: ${layer}; line-height: 1.65; overflow-wrap: anywhere; }
		.pp-advisor .pp-reply-actions { gap: 5px; margin-block-start: 7px; }
		.pp-advisor .pp-reply-actions button { font-size: 11px; }
		.pp-side-copy { border: 0; cursor: pointer; background: transparent; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-side-more-trigger { min-width: 28px; }
		.pp-side-more-panel { flex-basis: 100%; }
		.pp-side-more-panel[hidden] { display: none !important; }
		.pp-footer { padding: 0 10px 10px; }
		.pp-drawer :is(.pp-status,.pp-offline) { display: block; margin: 4px 6px; }
		.pp-drawer :is(.pp-status,.pp-offline,.pp-copy-error):empty { display: none; }
		.pp-status[data-busy]::before { content: ''; display: inline-block; width: 6px; height: 6px; border-radius: 50%;
			background: currentColor; margin-inline-end: 5px; animation: pp-pulse 1.2s ease-in-out infinite; }
		@keyframes pp-pulse { 50% { opacity: .35; } }
		/* Mirror the DSH composer skin, without routing SideChat into the main draft. */
		.pp-composer {
			box-sizing: border-box; border: 0; border-radius: var(--dsw-radius-panel, 20px);
			--dsw-elevation-stroke-color: var(--dsw-alias-border-l2);
			background: var(--dsw-specific-input-major, ${canvas}); box-shadow: var(--dsw-elevation-soft, none);
			display: flex; flex-direction: column; gap: 4px; padding-top: 7px;
		}
		.pp-composer textarea { display: block; box-sizing: border-box; width: 100%; min-height: 32px; border: 0;
			background: transparent; color: var(--dsw-alias-label-primary); caret-color: var(--dsw-alias-state-business-primary);
			resize: none; overflow-y: auto; padding: 4px 12px 0 14px;
			font: 400 var(--dsh-content-font-size, 14px)/calc(24px + var(--dsh-content-font-delta, 0px)) var(--dsw-font-family, system-ui);
		}
		.pp-composer textarea::placeholder { color: var(--dsw-alias-label-caption); opacity: 1; }
		.pp-drawer .pp-composer .pp-send { width: 34px; height: 34px; flex: none; padding: 0; border: 0;
			border-radius: 999px; corner-shape: round; background: ${primary}; color: #fff;
			transition: background-color .1s;
		}
		.pp-drawer .pp-composer .pp-send:disabled { opacity: .4; }
		.pp-drawer .pp-composer .pp-send:hover:not(:disabled), .pp-settings .pp-primary:hover {
			background: var(--dsw-alias-button-info-hover, ${primary});
		}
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

		/* New-session layout. Native workspace and composer remain mounted. */
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) {
			display: grid; grid-template-columns: max-content minmax(0,1fr); align-items: center;
			column-gap: 12px; row-gap: 12px; width: min(100%, 752px); max-width: 752px;
		}
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > :first-child {
			grid-area: 1 / 1 / 2 / -1; justify-self: center; margin-bottom: 20px;
		}
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > :has(> [data-slot="conversation.hero.agentPreset"]) {
			grid-area: 2 / 1 / 3 / 2; justify-self: start; margin: 0; width: auto; min-width: 0;
		}
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) [data-slot="conversation.hero.agentPreset"] { display: none !important; }
		[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > [data-slot="conversation.composer.bar"] {
			display: block !important; grid-area: 3 / 1 / 4 / -1; width: 100%;
		}
		[class*="_composerHero"]:has(.pp-ui-preview) [data-composer-card] { width: 100%; }
		[class*="_composerHero"]:has(.pp-ui-preview) [data-composer-card] [contenteditable="true"] { min-height: 48px; }
		[class*="_composerHero"]:has(.pp-ui-preview[data-pp-ui-readonly="true"]) [data-composer-card] button:is([aria-label^="访问模式"],[aria-label^="Access mode"]) { display: none; }
		.pp-mode-dock.pp-ui-preview { display: contents; }
		.pp-ui-preview .pp-mode-segment {
			grid-area: 2 / 1 / 3 / -1; display: grid;
			grid-template-columns: minmax(0,1fr) repeat(2,60px) minmax(0,1fr);
			justify-self: stretch; align-items: center; margin-block: 6px;
			pointer-events: none; min-width: 0; padding: 0; gap: 8px; border: 0; background: transparent;
			font: 500 13px/20px var(--dsw-font-family, system-ui);
		}
		.pp-ui-preview .pp-mode-segment > button {
			position: relative; justify-content: center; pointer-events: auto;
			min-height: 36px; padding: 6px 12px; border-radius: 8px;
			color: var(--dsw-alias-label-secondary, inherit);
		}
		.pp-ui-preview .pp-mode-segment > button[data-pp-mode="chat"] { grid-column: 2; }
		.pp-ui-preview .pp-mode-segment > button[data-pp-mode="work"] { grid-column: 3; }
		.pp-ui-preview .pp-mode-segment > button[aria-pressed="true"] {
			color: var(--dsw-alias-label-primary, inherit); background: transparent;
			font-weight: 650; border-color: transparent; box-shadow: none;
		}
		.pp-ui-preview .pp-mode-segment > button[aria-pressed="true"]::after {
			content: ''; position: absolute; inset: auto 12px 1px; height: 2px;
			background: currentColor; border-radius: 2px;
		}
		.pp-ui-preview .pp-mode-segment > button:hover {
			background: ${layer}; color: var(--dsw-alias-label-primary, inherit);
		}
		.pp-ui-preview .pp-mode-segment > button[aria-expanded] {
			grid-column: 4; justify-self: start; justify-content: start; gap: 3px;
			min-width: 32px; max-width: 100%; padding-inline: 5px;
		}
		.pp-ui-preview .pp-work-preset-label { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
		.pp-ui-preview .pp-mode-segment > button[aria-expanded] svg { flex: none; }
		.pp-ui-preview .pp-work-access { flex: none; white-space: nowrap; font: 400 11px/16px var(--dsw-font-family,system-ui); color: var(--dsw-alias-label-secondary); }
		.pp-ui-preview .pp-suggestions {
			grid-area: 4 / 1 / 5 / -1; justify-content: center; margin: 0;
			padding-inline: 4px; gap: 2px 10px; min-width: 0;
			font: 500 12px/18px var(--dsw-font-family, system-ui);
		}
		.pp-ui-preview .pp-suggestions > .pp-pill {
			display: inline-flex; align-items: center; gap: 4px;
			min-height: 32px; padding: 4px 8px; border-radius: 8px;
			border: 0; background: transparent; color: var(--dsw-alias-label-secondary, inherit);
		}
		.pp-ui-preview .pp-suggestions > .pp-pill > span { opacity: .72; }
		.pp-ui-preview .pp-suggestions > .pp-pill:hover { background: ${layer}; color: var(--dsw-alias-label-primary, inherit); }
		.pp-ui-preview :is(.pp-pill, .pp-mode-segment > button):focus-visible { outline-offset: 2px; z-index: 1; }
		.pp-draft-notice { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-width: 0; overflow-wrap: anywhere; }
		.pp-ui-preview .pp-draft-notice { grid-area: 5 / 1 / 6 / -1; padding-inline: clamp(12px, 2.5vw, 27px); }
		.pp-ui-preview > [role="alert"] { grid-area: 5 / 1 / 6 / -1; }
		.pp-ui-preview .pp-mode-popover { pointer-events: auto; left: 50%; right: auto; transform: translateX(-50%); }
		@media (max-width: 540px) {
			[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) { row-gap: 11px; }
			.pp-ui-preview .pp-mode-segment { grid-row: 3; }
			[class*="_composerHero"]:has(> [data-slot="conversation.input.dock"] > .pp-ui-preview) > [data-slot="conversation.composer.bar"] { grid-row: 4 / 5; }
			.pp-ui-preview .pp-suggestions { grid-row: 5 / 6; }
			.pp-ui-preview > :is(.pp-draft-notice, [role="alert"]) { grid-row: 6 / 7; }
		}
		@media (max-width: 380px) {
			.pp-ui-preview .pp-suggestions { min-height: 66px; align-content: start; }
			.pp-ui-preview .pp-mode-segment .pp-work-access {
				max-width: calc(100% - 20px); white-space: normal; overflow-wrap: anywhere; line-height: 12px;
			}
			.pp-ui-preview .pp-mode-popover { box-sizing: border-box; inset-inline: 0; min-width: 0; transform: none; }
		}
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
		.pp-dot-memory, .pp-session-hud { position: relative; }
		/* Only the assistant's own title row carries this identity. */
		[class$="_header"]:has(.pp-assistant-identity) { border-bottom: 0; }
		header:has(.pp-assistant-identity) :is([data-conversation-tabs], [class$="_tabs"]:has([data-conversation-tabs])) { display: none; }
		[class$="_titleRow"]:has(.pp-assistant-identity) {
			position: relative; min-height: 108px; align-items: flex-start;
		}
		[class$="_titleRow"]:has(.pp-assistant-identity) > [class$="_titleCluster"] > [class$="_crumbs"],
		[class$="_titleRow"]:has(.pp-assistant-identity) [class$="_headerActions"] span[class$="_label"][title="持续对话、规划和工程编排"] { display: none; }
		[class$="_titleRow"]:has(.pp-assistant-identity) > :is([class$="_titleCluster"],[class$="_headerUtilities"],[data-conversation-header-corner]) { min-height: 30px; }
		.pp-assistant-identity {
			position: absolute; inset-block-start: 5px; inset-inline-start: 50%; transform: translateX(-50%);
			display: grid; justify-items: center; gap: 1px; margin: 0; padding: 0; pointer-events: none;
			color: var(--dsw-alias-label-primary); font: 600 14px/22px var(--dsw-font-family, system-ui);
		}
		.pp-assistant-face { display: grid; place-items: center; width: 80px; height: 80px; }
		.pp-assistant-face :is(picture,img) { display: block; width: 100%; height: 100%; image-rendering: pixelated; }
		.pp-assistant-name { padding: 0; }
		[class$="_titleRow"]:has(.pp-assistant-identity[data-pp-compact]) { min-height: 54px; align-items: center; }
		.pp-assistant-identity[data-pp-compact] {
			inset-block-start: 50%; transform: translate(-50%, -50%);
			display: flex; align-items: center; gap: 7px; white-space: nowrap;
		}
		.pp-assistant-identity[data-pp-compact] .pp-assistant-face { width: 36px; height: 36px; }
		@media (max-width: 680px) {
			[class$="_titleRow"]:has(.pp-assistant-identity) { min-height: 127px; }
			.pp-assistant-identity { inset-block-start: 33px; }
			.pp-assistant-face { width: 66px; height: 66px; }
			[class$="_titleRow"]:has(.pp-assistant-identity[data-pp-compact]) { min-height: 56px; }
		}
		/* Only Assistant replaces native activity chrome. */
		[data-conversation-content]:has([data-pp-dot-control])
			:is([data-composer-stat], [data-composer-stats], [data-chat-running],
			[data-chat-flow-kind="turn-process"]:has(button[data-turn-process] [class$="_durationNumber"]),
			[data-step-process][data-chat-group-key], [data-chat-group-part="reasoning"], [data-chat-flow-kind="tool-call"], [data-chat-flow-kind="system-prompt"],
			[data-chat-flow-kind="assistant-step"] div:has(> .lcKema_root),
			[data-composer-card] button[class*="_primary"]:has(svg rect)) { display: none; }
		[data-conversation-content]:has([data-pp-dot-control])
			[data-chat-flow-kind="assistant-step"]:not([data-chat-group-part="reasoning"]) .hWmORq_body:not(:empty):not(:has(> div:only-child > .lcKema_root)),
		.pp-dot-ellipsis {
			box-sizing: border-box; width: fit-content; max-width: min(calc(var(--dsh-chat-content-width, 748px) * .702), 82%);
			border-radius: var(--dsw-radius-xl); padding: 10px 16px; background: ${layer};
			line-height: calc(22px + var(--dsh-content-font-delta, 0px)); overflow-wrap: anywhere;
		}

		.pp-dot-ellipsis { order: 999999; }
		.pp-session-hud { display: flex; align-items: center; gap: 4px; font-size: 12px; }
		.pp-hud-readonly { cursor: default; color: var(--dsw-alias-label-secondary); }
		.pp-session-hud [data-tone="warn"] { color: var(--dsw-alias-state-warn-primary, #9b5900); }
		.pp-session-hud [data-tone="trigger"] { color: var(--dsw-alias-state-error-primary, #b23b49); }
		.pp-hud-panel { min-width: min(310px, 84vw); white-space: normal; }
		.pp-hud-panel ul { list-style: none; padding: 0; }
		.pp-hud-panel li { border-top: .5px solid var(--dsw-alias-border-l2); padding: 4px 0; overflow-wrap: anywhere; }
		.pp-hud-panel li small { display: block; color: var(--dsw-alias-label-secondary); }
		.pp-hud-panel progress { max-width: 75%; accent-color: ${primary}; }

		.pp-handoff-toast { box-sizing: border-box; position: fixed; z-index: 1000; pointer-events: none;
			inset-block-start: max(60px, env(safe-area-inset-top)); inset-inline: 12px; margin-inline: auto;
			inline-size: max-content; max-inline-size: calc(100vw - 24px); padding: 9px 14px;
			border: ${border}; border-radius: var(--dsw-radius-md, 12px); background: ${canvas};
			color: var(--dsw-alias-label-primary, CanvasText); font-size: 13px; line-height: 1.4;
			box-shadow: 0 5px 18px rgba(0,0,0,.15); overflow-wrap: anywhere; }
		.pp-handoff-toast:empty { opacity: 0; }
		.pp-handoff { box-sizing: border-box; min-inline-size: 0; max-inline-size: 100%; }
		.pp-handoff-header { position: relative; }
		.pp-handoff-trigger, .pp-handoff-action { box-sizing: border-box; display: inline-flex; align-items: center; gap: 7px;
			min-block-size: 34px; padding: 5px 10px; border: 0; border-radius: var(--dsw-radius-sm, 8px);
			color: inherit; background: transparent; font: inherit; text-align: start; cursor: pointer; }
		.pp-handoff-trigger { color: var(--dsw-alias-label-secondary, currentColor); font-weight: 550; }
		.pp-handoff-trigger .pp-icon-svg { flex: none; inline-size: 14px; block-size: 14px; }
		.pp-handoff-trigger .pp-icon-svg:last-child { inline-size: 11px; }
		.pp-handoff-trigger[aria-expanded="true"] .pp-icon-svg:last-child { transform: rotate(180deg); }
		.pp-handoff-trigger small { font-size: .85em; font-weight: 400; }
		.pp-handoff-trigger:hover, .pp-handoff-trigger[aria-expanded="true"], .pp-handoff-action:hover {
			background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-handoff-action:disabled { opacity: .55; cursor: default; }
		.pp-handoff-card { box-sizing: border-box; display: grid; gap: 10px; min-inline-size: 0;
			inline-size: min(100%, 440px); max-inline-size: 100%; margin-block-start: 5px;
			padding: 12px 14px; color: var(--dsw-alias-label-primary, currentColor);
			border: ${border}; border-radius: var(--dsw-radius-md, 12px); background: ${canvas};
			font-size: 13px; line-height: 1.5; text-align: start; white-space: normal; }
		.pp-handoff:not(.pp-handoff-header) .pp-handoff-card { inline-size: min(400px, calc(100vw - 40px)); }
		.pp-handoff-card.pp-hud-panel { inline-size: min(420px, calc(100vw - 24px)); max-inline-size: calc(100vw - 24px);
			max-height: min(56vh, 380px); margin: 0; }
		.pp-handoff-note { margin: 0; font-size: 12px; color: var(--dsw-alias-label-secondary, currentColor); overflow-wrap: anywhere; }
		.pp-handoff-excerpt { margin: 0; padding: 9px 11px; max-block-size: min(26vh, 190px); overflow: auto;
			border-radius: var(--dsw-radius-sm, 8px); background: ${layer}; color: inherit;
			font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
		.pp-handoff-actions, .pp-dot-recovery-actions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
		.pp-handoff-actions:empty { display: none; }
		.pp-handoff :focus-visible, .pp-dot-recovery-card :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 2px; }
		.pp-dot-loading-text { text-align: center; margin: 38px 16px; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-dot-recovery-card { box-sizing: border-box; inline-size: min(calc(100% - 32px), 440px);
			margin: clamp(24px, 10vh, 88px) auto 20px; padding: clamp(16px, 4vw, 26px); display: grid; gap: 12px;
			color: var(--dsw-alias-label-primary, currentColor); background: ${canvas};
			border: ${border}; border-radius: var(--dsw-radius-lg, 16px); line-height: 1.5; }
		.pp-dot-recovery-emblem { display: grid; place-items: center; inline-size: 34px; block-size: 34px;
			border-radius: 9px; background: ${layer}; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-dot-recovery-emblem .pp-icon-svg { inline-size: 18px; block-size: 18px; }
		.pp-dot-recovery-card h2 { margin: 0; font-size: 20px; font-weight: 620; line-height: 1.35; overflow-wrap: anywhere; }
		.pp-dot-recovery-context { margin: 0; font-size: 13px; color: var(--dsw-alias-label-secondary, currentColor); overflow-wrap: anywhere; }
		.pp-dot-recovery-facts { display: grid; gap: 0; margin: 2px 0; border-block: ${border}; font-size: 13px; }
		.pp-dot-recovery-facts > div { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 2px 8px; padding: 8px 0; }
		.pp-dot-recovery-facts > div + div { border-block-start: ${border}; }
		.pp-dot-recovery-facts dd { margin: 0; color: var(--dsw-alias-label-secondary, currentColor); }
		.pp-dot-recovery-actions { justify-content: flex-end; padding-block-start: 2px; }
		.pp-action-primary { padding-inline: 14px; font-weight: 580; color: var(--dsw-alias-button-info-label, white);
			background: ${primary}; }
		.pp-action-primary:not(:disabled):hover { background: var(--dsw-alias-button-info-fill-hover, ${primary}); }
		@media (max-width: 600px) {
			.pp-handoff-trigger, .pp-handoff-action { min-block-size: 44px; }
			.pp-handoff-card.pp-hud-panel { position: fixed; inset: 65px 12px auto; inline-size: auto; }
			.pp-dot-recovery-card { margin-block-start: 24px; }
		}
		.pp-dot-memory .pp-mode-popover { max-height: 50vh; overflow: auto; min-width: min(340px, 84vw); }
		.pp-memory-pane { display: grid; gap: 8px; white-space: normal; }
		.pp-dot-memory .pp-dot-options-list { min-width: min(192px, 80vw); }
		.pp-dot-options-trigger { width: 32px; height: 30px; padding: 0; border: 0; border-radius: 7px;
			display: inline-grid; place-items: center; background: transparent; color: var(--dsw-alias-label-secondary, currentColor); cursor: pointer; }
		.pp-dot-options-trigger:hover, .pp-dot-options-trigger[aria-expanded="true"], .pp-dot-option:hover {
			background: var(--dsw-alias-interactive-bg-hover, ${layer}); }
		.pp-dot-option { display: flex; gap: 8px; align-items: center; width: 100%; text-align: left; padding: 7px 8px;
			border: 0; border-radius: 7px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
		.pp-dot-options-heading { display: flex; gap: 6px; align-items: center; }
		.pp-dot-options-heading h4 { margin: 0; }
		.pp-dot-stats-list { margin: 0; padding-inline-start: 24px; }
		/* Archive ordinary context readings in Assistant options, not urgent warnings. */
		header:has(.pp-assistant-identity) [data-powerpack-hud="watermark"]:not([data-tone]) { display: none; }
		.pp-memory-pane textarea { box-sizing: border-box; width: 100%; max-height: 26vh; resize: vertical; padding: 7px;
			border: .5px solid var(--dsw-alias-border-l2); border-radius: 8px; background: ${layer}; color: inherit; font: 12px ${mono}; }
		.pp-memory-pane .pp-md { overflow-wrap: anywhere; }
		.pp-mode-dock :focus-visible, .pp-dot-memory :focus-visible, .pp-session-hud :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, Highlight); }
		[data-composer-card] [class$="_row"]:has(>[class$="_tools"]) {
			border-top: .5px solid var(--dsw-alias-border-l1, rgba(127,127,127,.16)); padding-top: 8px;
		}
		:is([data-composer-card] button[aria-haspopup="menu"][class$="_trigger"], .pp-composer-bar select.pp-model-pill) {
			border: 0; box-shadow: none; background: transparent; border-radius: 6px; padding-inline: 8px; min-height: 28px;
			font-family: inherit; font-size: var(--dsh-content-font-size-secondary,13px); font-weight: 400;
		}
		:is([data-composer-card] button[aria-haspopup="menu"][class$="_trigger"], .pp-composer-bar select.pp-model-pill):hover:not(:disabled),
		[data-composer-card] button[aria-haspopup="menu"][class$="_trigger"][aria-expanded="true"] {
			background: var(--dsw-alias-interactive-bg-hover, ${layer});
		}
		:is([data-composer-card] button[aria-haspopup="menu"][class$="_trigger"], .pp-composer-bar select.pp-model-pill):focus-visible {
			outline: 2px solid var(--dsw-focus-ring-color, Highlight); outline-offset: 1px;
		}
		.pp-composer-bar { gap: 10px; padding: 2px 8px 6px; min-width: 0; }
		.pp-side-model { position: relative; display: block; flex: 0 1 auto; min-width: 0; max-width: 100%; }
		.pp-composer-bar .pp-side-model select.pp-model-pill { display: block; width: 100%; max-width: 100%;
			height: 28px; padding: 0 26px 0 8px; appearance: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--dsw-alias-label-secondary);
			font: 400 13px/20px var(--dsw-font-family, system-ui); border-radius: var(--dsw-radius-sm, 6px);
		}
		.pp-side-model select.pp-model-pill:disabled { color: var(--dsw-alias-label-dimmed); cursor: default; }
		.pp-side-model svg { position: absolute; inset-inline-end: 7px; top: 50%; transform: translateY(-50%);
			color: var(--dsw-alias-label-caption); width: 16px; height: 16px; pointer-events: none;
		}
		.pp-side-model select:open + svg { transform: translateY(-50%) rotate(180deg); }
		.pp-composer-bar > small { font-size: 11px; color: var(--dsw-alias-label-caption); white-space: nowrap; }
		.pp-composer-bar > small { margin-inline-start: auto; }
		.pp-composer-bar > .pp-send { margin-inline-start: auto; }
		.pp-composer-bar > small:not([hidden]) + .pp-send { margin-inline-start: 0; }
		[id$="-menu"][class$="_menu"] { border-radius: var(--dsw-radius-md, 12px); }
		@supports (appearance: base-select) {
			.pp-composer-bar .pp-side-model select.pp-model-pill, .pp-model-pill::picker(select) { appearance: base-select; }
			.pp-model-pill::picker-icon { display: none; }
			.pp-model-pill::picker(select) { border: ${border}; color: inherit; background: ${canvas};
				border-radius: var(--dsw-radius-md, 12px); padding: 4px; }
			.pp-model-pill option { border-radius: 6px; padding: 5px; }
			.pp-model-pill option:hover { background: ${layer}; }
		}
		@media (max-width: 370px) { .pp-header { gap: 4px; padding-inline: 8px; } .pp-composer-bar small { display: none; } .pp-composer-bar > small:not([hidden]) + .pp-send { margin-inline-start: auto; } }
		@media (prefers-reduced-motion: reduce) { .pp-drawer:not([hidden]), .pp-status[data-busy]::before { animation: none; } }
	`;
	document.head.append(style);
	return () => style.remove();
}
function activeMainId(ctx) {
	const rows = Object.values(ctx.get('sessions')?.list?.getSnapshot()?.byId ?? {}).filter(row => row.retainedBy?.mainView);
	return rows.length === 1 ? rows[0].id : null;
}
function fillMainComposer(ctx, text, { append = false, requireEmpty = false, expectedSessionId, onDraftPresent } = {}) {
	const id = activeMainId(ctx);
	if (!id || (expectedSessionId && id !== expectedSessionId)) return false;
	const binding = ctx.get('sessions')?.binding(id);
	const editor = binding && ctx.get('conversation')?.input?.for(binding.ctx);
	const state = editor?.state.getSnapshot();
	if (!state || state.phase !== 'plain' || activeMainId(ctx) !== id) return false;
	const { draft, draftRev, occurrences = [], attachmentIds = [] } = state;
	if (requireEmpty && (draft.length || attachmentIds.length || occurrences.length)) {
		onDraftPresent?.();
		return false;
	}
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
	background: 'var(--dsw-alias-bg-layer-1, ' + canvas + ')',
	color: 'var(--dsw-alias-label-primary, CanvasText)',
	borderLeft: border,
	boxShadow: 'var(--dsw-elevation-prominent, -8px 0 28px rgba(0,0,0,.18))',
	flexDirection: 'column',
	display: 'flex',
	pointerEvents: 'auto',
};
function createFrameScheduler(win, fn) {
	let scheduled = false, rafId = null, disposed = false;
	function run() {
		scheduled = false; rafId = null;
		if (!disposed) fn();
	}
	return {
		schedule() {
			if (disposed || scheduled) return;
			scheduled = true;
			if (typeof win?.requestAnimationFrame === 'function') rafId = win.requestAnimationFrame(run);
			else queueMicrotask(run);
		},
		cancel() {
			disposed = true;
			if (rafId !== null) win.cancelAnimationFrame?.(rafId);
			rafId = null;
			scheduled = false;
		},
	};
}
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
function mountWingLayout(host, launch, drawer, collapse, resize, sidechat, boundSessionId, focusClose) {
	const doc = host.ownerDocument, win = doc.defaultView;
	const visible = node => node?.isConnected && node.getClientRects().length > 0;
	const one = (root, selector) => {
		const rows = [...root.querySelectorAll(selector)].filter(visible);
		return rows.length === 1 ? rows[0] : null;
	};
	// Native turn navigator, including hosts with a different UI locale.
	const railSelector = 'nav[aria-label="Turn navigation"], nav[aria-label="轮次导航"], [class$="_slot"] > nav[aria-label][class$="_frame"]';
	let root, saved, observer, rightObserver, rightColumn, railObserver, rail, dragging = false, allowed = false, originalPadding = 0;
	let scheduler;
	function scheduleLayout() {
		if (!allowed) return;
		scheduler ??= createFrameScheduler(win, () => update());
		scheduler.schedule();
	}
	function syncLauncher() {
		const nextRail = [...root.querySelectorAll(railSelector)].find(node =>
			node.closest('[data-conversation-content]') === root);
		if (nextRail !== rail) {
			if (rail) observer?.unobserve(rail);
			rail = nextRail;
			if (rail) observer?.observe(rail);
		}
		const rect = rail?.getBoundingClientRect();
		const style = rect?.width && rect?.height ? win.getComputedStyle(rail) : null;
		const occupied = style && !['hidden', 'collapse'].includes(style.visibility) &&
			rail.getAttribute('aria-hidden') !== 'true';
		launch.style.right = occupied ? Math.max(10, Math.ceil(root.getBoundingClientRect().right - rect.left) + 8) + 'px' : '';
		if (occupied) launch.classList.add('pp-rail-shift'); else launch.classList.remove('pp-rail-shift');
	}
	function restore() {
		scheduler?.cancel();
		scheduler = undefined;
		observer?.disconnect(); rightObserver?.disconnect(); railObserver?.disconnect();
		observer = rightObserver = rightColumn = railObserver = rail = undefined;
		if (root) {
			for (const [key, value] of Object.entries(saved)) {
				if (value[0]) root.style.setProperty(key, value[0], value[1]); else root.style.removeProperty(key);
			}
			delete root.dataset.ppWingLayout;
			host.append(launch, drawer, collapse, resize); root = undefined;
		}
		launch.style.right = ''; launch.classList.remove('pp-edge', 'pp-rail-shift'); drawer.classList.remove('pp-wing');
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
			if (typeof win.ResizeObserver === 'function') { observer = new win.ResizeObserver(scheduleLayout); observer.observe(root); }
			if (typeof win.MutationObserver === 'function') {
				// Rail mounts can happen without any outer resize.
				const includesRail = node => node.nodeType === 1 &&
					(node === rail || node.matches(railSelector) || node.querySelector(railSelector));
				railObserver = new win.MutationObserver(records => {
					if (records.some(record => record.type === 'attributes'
						? record.target === rail || record.target.matches(railSelector)
						: [...record.addedNodes, ...record.removedNodes].some(includesRail))) scheduleLayout();
				});
				railObserver.observe(root, { childList: true, subtree: true, attributes: true,
					attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'aria-label'] });
			}
			rightColumn = doc.querySelectorAll('[data-rightbar-col]')[0];
			if (rightColumn && typeof win.MutationObserver === 'function') {
				rightObserver = new win.MutationObserver(scheduleLayout);
				rightObserver.observe(rightColumn, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'aria-hidden'] });
				if (rightColumn.parentElement) rightObserver.observe(rightColumn.parentElement, { attributes: true, attributeFilter: ['data-rightbar-collapsed', 'data-rightbar-fullscreen'] });
			}
		}
		syncLauncher();
		const open = !drawer.hidden, width = sidechat.getSnapshot().wingWidth ?? 380;
		const nativeRightbar = [...(rightColumn?.children ?? [])].some(el => visible(el) && el.getBoundingClientRect().width > 0 && el.getAttribute('aria-hidden') !== 'true') || [...doc.querySelectorAll('[data-rightbar-fullscreen], [data-rightbar-open="true"], [data-slot="rightbar"]')].some(visible);
		const rect = root.getBoundingClientRect();
		const viewportWidth = doc.documentElement.clientWidth || win.innerWidth;
		const viewportHeight = doc.documentElement.clientHeight || win.innerHeight;
		const horizontallyClipped = rect.left < -1 || rect.right > viewportWidth + 1;
		const push = open && !nativeRightbar && !horizontallyClipped && root.clientWidth - originalPadding - width >= 640;
		// Legacy DSH can scroll its overflow-hidden frame horizontally to keep
		// a focused descendant on screen. In a narrow window, keep the drawer
		// in the viewport without writing to the host's scroll position.
		const dock = open && !push && (viewportWidth <= 640 || horizontallyClipped);
		const inset = push ? width : 0;
		root.dataset.ppWingLayout = open ? (push ? 'push' : 'overlay') : 'closed';
		root.style.setProperty('--pp-wing-w', width + 'px'); root.style.setProperty('--pp-wing-inset', inset + 'px');
		root.style.paddingInlineEnd = originalPadding + inset + 'px';
		const edge = push ? width : Math.min(390, viewportWidth * 0.94, root.clientWidth);
		Object.assign(drawer.style, {
			position: dock ? 'fixed' : 'absolute', right: '0',
			top: dock ? Math.max(0, Math.min(rect.top, viewportHeight)) + 'px' : '0',
			bottom: dock ? Math.max(0, viewportHeight - rect.bottom) + 'px' : '0',
			width: push || dock ? edge + 'px' : 'min(390px, 94vw, 100%)',
			zIndex: dock ? drawerStyle.zIndex : '40',
			background: push ? canvas : 'var(--dsw-alias-bg-overlay, ' + canvas + ')',
			backdropFilter: push ? 'none' : 'blur(16px)', boxShadow: push ? 'none' : drawerStyle.boxShadow });
		drawer.dataset.wingMode = push ? 'push' : 'overlay';
		const hideCollapse = !open || dock || (!push && root.clientWidth - edge < 50);
		const restoreFocus = open && ((!push && doc.activeElement === resize) || (hideCollapse && doc.activeElement === collapse));
		collapse.hidden = hideCollapse;
		resize.hidden = !push;
		if (restoreFocus) focusClose();
		if (push) {
			resize.setAttribute('aria-valuemin', '340');
			resize.setAttribute('aria-valuemax', String(maxWingWidth()));
			resize.setAttribute('aria-valuenow', String(width));
		}
		collapse.style.right = (edge + 10) + 'px'; resize.style.right = Math.max(0, width - 4) + 'px';
		// No modal focus trap: SideChat is intentionally nonmodal, including
		// overlay mode. Esc returns focus to the scoped opening control.
	}
	function maxWingWidth() { return Math.max(340, Math.min(480, Math.floor((root?.clientWidth ?? 0) - originalPadding - 640))); }
	function pointerDown(event) { if (resize.hidden) return; dragging = true; resize.setPointerCapture(event.pointerId); }
	function pointerMove(event) {
		if (dragging && root) { sidechat.setWingWidth(Math.min(maxWingWidth(), Math.round(root.getBoundingClientRect().right - event.clientX))); update(); }
	}
	function pointerEnd() { dragging = false; }
	resize.addEventListener('pointerdown', pointerDown); resize.addEventListener('pointermove', pointerMove);
	resize.addEventListener('pointerup', pointerEnd); resize.addEventListener('pointercancel', pointerEnd);
	resize.addEventListener('lostpointercapture', pointerEnd);
	resize.addEventListener('keydown', event => {
		if (resize.hidden || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		const width = sidechat.getSnapshot().wingWidth ?? 380;
		sidechat.setWingWidth(event.key === 'Home' ? 340 : event.key === 'End' ? maxWingWidth() :
			Math.min(maxWingWidth(), width + (event.key === 'ArrowLeft' ? 10 : -10)));
		update();
	});
	win.addEventListener('resize', scheduleLayout);
	return { update, dispose() { allowed = false; win.removeEventListener('resize', scheduleLayout); restore(); } };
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

function composerGlyph(doc, name) {
	const ns = 'http://www.w3.org/2000/svg';
	const svg = doc.createElementNS(ns, 'svg');
	for (const [key, value] of Object.entries({viewBox: '0 0 16 16', width: '16', height: '16', 'aria-hidden': 'true'}))
		svg.setAttribute(key, value);
	const shape = doc.createElementNS(ns, name === 'stop' ? 'rect' : 'path');
	const props = name === 'stop'
		? {x: '3', y: '3', width: '10', height: '10', rx: '3', fill: 'currentColor'}
		: name === 'down'
			? {d: 'M4.5 6.5 8 10l3.5-3.5', stroke: 'currentColor', 'stroke-width': '1.15', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none'}
			: {d: 'M8.3125 0.980183C8.66767 1.0531 8.97902 1.20418 9.2627 1.43233C9.48724 1.61297 9.73029 1.85793 9.97949 2.10714L14.707 6.83468L13.293 8.24874L9 3.95577V15.0417H7V3.95577L2.70703 8.24874L1.29297 6.83468L6.02051 2.10714C6.26971 1.85793 6.51277 1.61297 6.7373 1.43233C6.97662 1.23986 7.28445 1.04402 7.6875 0.980183C7.8973 0.947006 8.1031 0.95516 8.3125 0.980183Z', fill: 'currentColor'};
	for (const [key, value] of Object.entries(props)) shape.setAttribute(key, value);
	svg.append(shape);
	return svg;
}

let nextSideDrawerId = 0;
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
	const launch = button('pp-launch pp-side-trigger', () => {
		if (launch.getAttribute('aria-disabled') !== 'true') void sidechat.open();
	});
	launch.append(icon('arrowLeft', doc));
	const drawer = element('aside', 'pp-drawer pp-side-motion', drawerStyle);
	drawer.id = 'pp-sidechat-' + ++nextSideDrawerId;
	launch.setAttribute('aria-controls', drawer.id);
	launch.setAttribute('aria-haspopup', 'dialog');
	drawer.setAttribute('role', 'dialog');
	drawer.tabIndex = -1;
	drawer.hidden = launch.hidden = true;
	const collapse = button('pp-wing-collapse', () => { void sidechat.close(); });
	collapse.append(icon('arrowRight', doc)); collapse.hidden = true;
	const resize = element('div', 'pp-wing-resize'); resize.hidden = true; resize.tabIndex = 0;
	resize.setAttribute('role', 'separator'); resize.setAttribute('aria-orientation', 'vertical');
	resize.setAttribute('aria-label', t('sideChatTitle'));
	host.append(launch, drawer, collapse, resize);

	const heading = element('header', 'pp-header');
	const identity = element('div', 'pp-side-identity');
	const titleLine = element('div', 'pp-side-title');
	const controls = element('div', 'pp-side-controls');
	const title = element('strong');
	const star = icon('panel', doc);
	star.classList.add('pp-title-mark');
	const badge = element('span', 'pp-readonly', { ...ui.badge, ...ui.success });
	const compatBadge = element('span', 'pp-compat', { ...ui.badge, ...ui.warn });
	titleLine.append(star, title, badge, compatBadge);
	const contextBar = element('small', 'pp-wing-bound', muted);
	identity.append(titleLine, contextBar);

	const gauge = element('div', 'pp-gauge');
	gauge.id = drawer.id + '-context';
	gauge.hidden = true;
	const updateGauge = mountGauge(gauge, true);
	const toggle = button('pp-icon pp-side-gauge-trigger', () => setGauge(gauge.hidden));
	toggle.textContent = '···';
	toggle.setAttribute('aria-controls', gauge.id);
	function setGauge(expanded) {
		gauge.hidden = !expanded;
		toggle.setAttribute('aria-expanded', String(expanded));
	}
	setGauge(false);
	const close = button('pp-icon', () => void sidechat.close());
	close.append(icon('close', doc));
	const layout = mountWingLayout(host, launch, drawer, collapse, resize, sidechat, boundSessionId,
		() => close.focus({ preventScroll: true }));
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
	const prompts = chipKeys.map((key) =>
		button('pp-chip', () => void sidechat.ask(t(key === 'chipSteer' ? 'chipSteerPrompt' : key)), ui.chip),
	);
	const refresh = button('', () => void sidechat.refresh(true), ui.btn);
	const status = element('small', 'pp-status', muted);
	status.setAttribute('role', 'status');
	const offline = element('small', 'pp-offline', ui.error);
	offline.setAttribute('role', 'alert');
	const tools = element('small', 'pp-tools pp-tool-progress', ui.badge);
	tools.hidden = true;
	const copyError = element('small', 'pp-copy-error', ui.error);
	copyError.setAttribute('role', 'alert');
	const actions = element('div', 'pp-reply-actions', ui.flow);
	const replyPill = { borderRadius: 999, height: 28, padding: '0 8px', lineHeight: '18px', whiteSpace: 'nowrap' };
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
	const copy = button('pp-side-copy', () => void copyText(), replyPill);
	const insert = button(
		'pp-insert',
		() => {
			if (sidechat.getSnapshot().target === boundSessionId && activeSession() === boundSessionId && fillComposer(lastText, { append: true, expectedSessionId: boundSessionId })) void sidechat.close();
			else void copyText();
		},
		{ ...ui.btnPrimary, ...replyPill },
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
	}, { ...ui.btn, ...replyPill });
	const morePanel = element('div', 'pp-side-more-panel');
	morePanel.id = drawer.id + '-reply-actions';
	const more = button('pp-side-more-trigger', () => setMore(morePanel.hidden), { ...ui.btn, ...replyPill });
	more.textContent = '···';
	more.setAttribute('aria-controls', morePanel.id);
	function setMore(expanded) {
		morePanel.hidden = !expanded;
		more.setAttribute('aria-expanded', String(expanded));
	}
	setMore(false);
	morePanel.append(handoff);
	actions.append(insert, copy, more, morePanel, copyError);
	function updateCopy() {
		const copied = copyState === 'copiedInstruction';
		copy.disabled = sidechat.getSnapshot().busy;
		insert.disabled = copy.disabled;
		const label = (node, value) => { if (node.textContent !== value) node.textContent = value; };
		label(insert, t('sideInsertMain'));
		const moreLabel = t('sideMoreActions');
		if (more.title !== moreLabel) {
			more.title = moreLabel;
			more.setAttribute('aria-label', moreLabel);
		}
		label(handoff, t('handoffDot'));
		handoff.disabled = copy.disabled || handingOff;
		label(copy, t(copied ? copyState : 'copyInstruction'));
		copy.style.color = copied ? ui.success.color : '';
		label(copyError, ['copyFailed', 'handoffWorkspace', 'handoffUnavailable'].includes(copyState) ? t(copyState) : '');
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
	const keyboardHint = element('small', 'pp-keyboard-hint', muted);
	const send = element('button', 'pp-send');
	const sendIcon = composerGlyph(doc, 'send');
	const stopIcon = composerGlyph(doc, 'stop');
	send.append(sendIcon);
	send.type = 'submit';
	send.addEventListener('click', (event) => {
		if (!sidechat.getSnapshot().canStop) return;
		event.preventDefault();
		void sidechat.stopTurn();
	});
	const modelControl = element('span', 'pp-side-model');
	modelControl.append(modelSelect, composerGlyph(doc, 'down'));
	composerBar.append(modelControl, keyboardHint, send);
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
	footer.append(status, offline, recoveryBox, form);
	drawer.append(heading, gauge, tools, banner, log, footer);
	drawer.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
			// The browser can close its picker before Escape bubbles here. A key
			// originating in the model control always belongs to that control.
			if (event.defaultPrevented || event.composedPath().includes(modelSelect) ||
				doc.activeElement === modelSelect) return;
			if (!morePanel.hidden && actions.contains(event.target)) {
				event.preventDefault(); event.stopPropagation(); setMore(false); more.focus({ preventScroll: true }); return;
			}
			if (!gauge.hidden) { event.preventDefault(); event.stopPropagation(); setGauge(false); toggle.focus({ preventScroll: true }); return; }
			event.preventDefault();
			event.stopPropagation();
			void sidechat.close();
		}
	});

	let previousMessages, previousModels, previousPhase, previousTarget, opener, statusOff;
	let renderedRows = [];
	const archiveMarker = makeElement(doc, 'small', '', muted);
	function updateLog(state, latest, empty) {
		const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
		const archiveEnd = state.archive?.length ?? 0;
		const nodes = [];
		let replyRow;
		if (empty) {
			if (hint.textContent !== t('sideEmptyHint')) hint.textContent = t('sideEmptyHint');
			if (prompts[0]?.parentNode !== quick) quick.append(...prompts);
			nodes.push(welcome);
		} else {
			if (archiveEnd > 0 && archiveEnd < state.messages.length && archiveMarker.textContent !== t('sidePrevious'))
				archiveMarker.textContent = t('sidePrevious');
			state.messages.forEach((message, index) => {
				const { role, text, stopped } = message;
				let row = renderedRows[index];
				if (row?.role !== role) {
					const node = element('div', role === 'user' ? 'pp-user' : 'pp-advisor', role === 'error' ? ui.bubbleError : undefined);
					const content = role === 'user' ? node : element('div', 'pp-md');
					if (content !== node) node.append(content);
					row = { node, content, role };
				}
				if (row.text !== text) {
					if (role === 'user') row.content.textContent = text;
					else row.content.replaceChildren(renderMarkdown(doc, text));
					row.text = text;
				}
				if (stopped && role !== 'user') {
					if (!row.stopped) {
						row.stopped = makeElement(doc, 'small', t('stopped'), muted);
						row.node.insertBefore(row.stopped, actions.parentNode === row.node ? actions : null);
					} else if (row.stopped.textContent !== t('stopped')) row.stopped.textContent = t('stopped');
				} else if (row.stopped) { row.stopped.remove(); row.stopped = undefined; }
				renderedRows[index] = row;
				if (index === archiveEnd && index > 0) nodes.push(archiveMarker);
				nodes.push(row.node);
				if (message === latest) replyRow = row.node;
			});
		}
		renderedRows.length = empty ? 0 : state.messages.length;
		if ((actions.parentNode ?? undefined) !== replyRow) {
			setMore(false);
			if (replyRow) replyRow.append(actions); else actions.remove();
		}
		const keep = new Set(nodes);
		for (const child of [...log.children]) if (!keep.has(child)) child.remove();
		let cursor = log.firstChild;
		for (const node of nodes) {
			if (node === cursor) cursor = cursor.nextSibling;
			else log.insertBefore(node, cursor);
		}
		if (atBottom) log.scrollTop = log.scrollHeight;
	}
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
		const mode = value?.sideChatAuth?.mode;
		const unavailable = eligible ? '' : t(snapshot.phase === 'error' ? 'sideUnavailable'
			: snapshot.phase !== 'ready' ? 'sideChecking'
			: mode === 'principal-missing' ? 'sideLocalOptIn' : mode === 'disabled' ? 'sideTurnOff'
			: mode === 'non-loopback-denied' || mode === 'non-owner-denied' ? 'sideUnavailable' : 'sideNotEligible');
		const opening = open && drawer.hidden;
		const closing = !open && !drawer.hidden;
		const focused = doc.activeElement;
		const restore = closing && active && !state.open && (drawer.contains(focused) || focused === collapse || focused === resize);
		if (opening) opener = focused;
		launch.title = unavailable || t('sideEdgeHint');
		launch.hidden = !active || open;
		launch.setAttribute('aria-expanded', String(open));
		launch.setAttribute('aria-label', t('sideChatTitle'));
		launch.setAttribute('aria-disabled', String(!eligible));
		launch.setAttribute('aria-description', unavailable);
		collapse.title = t('sideCollapse');
		collapse.setAttribute('aria-label', t('sideCollapse'));
		drawer.hidden = !open;
		drawer.inert = !open;
		layout.update(active && (open || !launch.hidden));
		if (!open) {
			if (closing) {
				if (restore) {
					const target = opener?.isConnected && opener !== doc.body && opener.getClientRects().length ? opener : launch;
					const rect = target.getBoundingClientRect();
					const preventScroll = rect.left >= 0 && rect.right <= doc.documentElement.clientWidth;
					target.focus({ preventScroll });
				}
				setGauge(false);
				setMore(false);
				resetCopy();
			}
			return;
		}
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
		follow.textContent = t('followMain');
		modelSelect.value = state.modelKey;
		modelSelect.title = modelSelect.value ? modelSelect.selectedOptions[0]?.textContent || '' : main?.route?.model || '';
		modelSelect.disabled = state.sending || state.phase !== 'ready' || !state.target;
		const context = main?.context;
		toggle.title = t('contextBudget');
		toggle.setAttribute('aria-label', t('contextBudget'));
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
			updateLog(state, latest, state.phase === 'ready' && state.target && !state.messages.length);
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
		if (opening && !state.busy && !opener?.closest('[data-composer-card]')) drawer.focus({ preventScroll: true });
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
const dotPanelId = 'powerpack-dot';
const validDotId = (id) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
const selectablePresets = new Set(['pp-chat', ...[...primaryPresets, ...specializedPresets].map(([id]) => id)]);
const readonlyPresets = new Set(['pp-chat', 'pp-review', 'pp-architect', 'pp-swarm-scout']);
const handoffPresets = new Set(['pp-build', 'pp-self-audit', 'pp-swarm-lite', 'pp-swarm-full', 'pp-brief']);
const handoffRefKey = 'powerpack.chatHandoffs.v2';
const handoffRefLimit = 12;
const handoffRefTtl = 15 * 60 * 1000;
const verifiedHandoffScope = (scope) => typeof scope === 'string' && /^owner:[a-f0-9]{64}$/i.test(scope);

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

function createHandoffAttachmentToast(ctx, t) {
	let node, target, timer;
	function clear() {
		clearTimeout(timer);
		target = undefined;
		if (node) node.textContent = '';
	}
	return {
		mount() {
			const doc = globalThis.document;
			if (!doc?.body) return;
			node = doc.createElement('div');
			node.className = 'pp-handoff-toast';
			node.setAttribute('role', 'status');
			doc.body.append(node);
			const unsubscribe = ctx.get('sessions')?.list?.subscribe?.(() => {
				if (target && activeMainId(ctx) !== target) clear();
			});
			return () => { unsubscribe?.(); clear(); node.remove(); node = undefined; };
		},
		show(sessionId) {
			if (!node || activeMainId(ctx) !== sessionId) return;
			clear();
			target = sessionId;
			node.textContent = t('chatHandoffAttachmentsOmitted');
			timer = setTimeout(clear, 4000);
		},
	};
}

function createModeActions(ctx, showAttachmentToast) {
	const selected = new Map();
	const handoffNotices = new Map(), handoffListeners = new Set();
	const handoffRequests = new Map(), recoveryRequests = new Map();
	let handoffRefs = new Map(), handoffAuthority, authorityEpoch = 0;
	const key = 'powerpack.lastMode';
	const presets = () => ctx.get('remote')?.agentPresets;
	function current(id) {
		if (selected.has(id)) return selected.get(id);
		const projected = ctx.get('sessions')?.list?.getSnapshot?.()?.byId?.[id]?.projectionValues?.agentPreset;
		if (selectablePresets.has(projected) || projected === 'pp-delegate') return projected;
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
		cacheSelection(id, preset);
	}
	function cacheSelection(id, preset) {
		selected.set(id, preset);
		if (selected.size > 64) selected.delete(selected.keys().next().value);
	}
	function remember(preset) {
		try {
			globalThis.localStorage?.setItem(key, preset);
		} catch {}
	}
	function readHandoffRefs(scope) {
		const refs = new Map();
		if (!verifiedHandoffScope(scope)) return refs;
		try {
			const raw = globalThis.sessionStorage?.getItem(handoffRefKey);
			if (!raw || raw.length > 4096) return refs;
			const now = Date.now();
			const { scope: storedScope, rows } = JSON.parse(raw) ?? {};
			if (storedScope !== scope || !Array.isArray(rows)) return refs;
			for (const row of rows.slice(-handoffRefLimit)) {
				if (validDotId(row?.sessionId) && validDotId(row.receiptId) &&
					row.expiresAt > now && row.expiresAt <= now + handoffRefTtl)
					refs.set(row.sessionId, { sessionId: row.sessionId, receiptId: row.receiptId, expiresAt: row.expiresAt });
			}
		} catch {}
		return refs;
	}
	function persistHandoffRefs() {
		try {
			const storage = globalThis.sessionStorage;
			if (!storage) return false;
			if (verifiedHandoffScope(handoffAuthority) && handoffRefs.size)
				storage.setItem(handoffRefKey, JSON.stringify({ scope: handoffAuthority, rows: [...handoffRefs.values()] }));
			else storage.removeItem(handoffRefKey);
			return true;
		} catch { return false; }
	}
	function rememberHandoffRef(sessionId, receiptId) {
		if (!verifiedHandoffScope(handoffAuthority) || !validDotId(receiptId)) return false;
		const now = Date.now();
		for (const [id, row] of handoffRefs) if (row.expiresAt <= now) handoffRefs.delete(id);
		handoffRefs.delete(sessionId);
		handoffRefs.set(sessionId, { sessionId, receiptId, expiresAt: now + handoffRefTtl });
		if (handoffRefs.size > handoffRefLimit) handoffRefs.delete(handoffRefs.keys().next().value);
		return persistHandoffRefs();
	}
	function changedHandoff() { for (const notify of handoffListeners) notify(); }
	function setHandoffNotice(id, notice) {
		handoffNotices.set(id, notice);
		if (handoffNotices.size > handoffRefLimit) handoffNotices.delete(handoffNotices.keys().next().value);
		changedHandoff();
	}
	function authorizeHandoff(next) {
		if (next === handoffAuthority) return;
		handoffAuthority = next;
		authorityEpoch++;
		handoffNotices.clear();
		handoffRefs = readHandoffRefs(next);
		// A connection interruption hides previews; a verified same owner can restore.
		if (next !== undefined) persistHandoffRefs();
		changedHandoff();
	}
	function handoffNotice(id, scope) {
		if (!scope || scope !== handoffAuthority) return;
		return handoffNotices.get(id) ?? handoffRefs.get(id) ??
			[...handoffNotices.values()].reverse().find(row => row.manual && row.sourceSessionId === id);
	}
	const requestHandoff = request => ctx.get('connection')?.rpc?.call('/api', NAMESPACE + '/chatHandoff', { args: { request } });
	function handoffValue(result) {
		const v = result?.value;
		if (!result?.ok || v?.accepted !== true || !validDotId(v.sessionId) || !validDotId(v.sourceSessionId) ||
			!handoffPresets.has(v.targetPreset) || typeof v.brief !== 'string' || typeof v.complete !== 'boolean')
			return null;
		return { ...v, hasExcerpt: typeof v.hasExcerpt === 'boolean' ? v.hasExcerpt : v.complete };
	}
	const hidden = () => globalThis.document?.visibilityState === 'hidden';
	function observeHandoffRoute(source) {
		let target, seen = false, cancelled = false;
		function read() {
			const active = activeMainId(ctx);
			if (hidden() || (seen ? active !== target : active && active !== source && active !== target))
				cancelled = true;
			if (target && active === target) seen = true;
			return active;
		}
		const unsubscribe = ctx.get('sessions')?.list?.subscribe?.(read);
		globalThis.document?.addEventListener?.('visibilitychange', read);
		read();
		return {
			read,
			target(id) { target = id; read(); },
			cancelled: () => cancelled,
			dispose() {
				unsubscribe?.();
				globalThis.document?.removeEventListener?.('visibilitychange', read);
			},
		};
	}
	function openAndFillHandoff(v, route, isCurrent) {
		return new Promise(resolve => {
			let opened = false, settled = false, announced = false;
			const finish = result => {
				if (settled) return;
				settled = true;
				clearInterval(interval);
				clearTimeout(deadline);
				resolve(result);
			};
			function attempt() {
				const active = route.read();
				if (!isCurrent() || route.cancelled()) return finish(false);
				if (!opened || active !== v.sessionId) return;
				if (!announced && v.attachmentsOmitted === true) {
					announced = true;
					// Notification failures must never interfere with the work draft.
					try { showAttachmentToast?.(v.sessionId); } catch {}
				}
				if (!v.complete && !v.hasExcerpt) return finish(false);
				let draftPresent = false;
				try {
					const added = fillMainComposer(ctx, v.brief, { append: true, requireEmpty: true, expectedSessionId: v.sessionId,
						onDraftPresent: () => { draftPresent = true; } });
					if (added || draftPresent) finish(added);
				} catch { finish(false); }
			}
			const interval = setInterval(attempt, 25);
			const deadline = setTimeout(() => finish(false), 2000);
			try {
				Promise.resolve(ctx.get('uiWorkspace').openSession(v.sessionId)).then(() => {
					if (settled) return;
					opened = true;
					attempt();
				}, () => finish(false));
			} catch { finish(false); }
		});
	}
	async function handoff(sourceSessionId, scope) {
		if (!validDotId(sourceSessionId) || activeMainId(ctx) !== sourceSessionId ||
			hidden() || !scope || scope !== handoffAuthority) throw new Error('Chat handoff unavailable');
		const route = observeHandoffRoute(sourceSessionId);
		const start = authorityEpoch;
		const isCurrent = () => authorityEpoch === start;
		try {
			const saved = savedMode();
			const targetPreset = handoffPresets.has(saved) ? saved : 'pp-build';
			const result = await requestHandoff({ sourceSessionId, targetPreset });
			const v = handoffValue(result);
			if (!v || v.sourceSessionId !== sourceSessionId || v.targetPreset !== targetPreset || !isCurrent())
				throw result?.error ?? new Error('Chat handoff unavailable');
			cacheSelection(v.sessionId, v.targetPreset);
			const canRecover = rememberHandoffRef(v.sessionId, v.receiptId);
			const row = { sessionId: v.sessionId, sourceSessionId, brief: v.brief, complete: v.complete, hasExcerpt: v.hasExcerpt, canRecover, manual: true };
			setHandoffNotice(v.sessionId, row);
			route.target(v.sessionId);
			if (!route.cancelled() && activeMainId(ctx) === sourceSessionId &&
				await openAndFillHandoff(v, route, isCurrent) && isCurrent())
				setHandoffNotice(v.sessionId, { ...row, manual: false });
			return v.sessionId;
		} finally { route.dispose(); }
	}
	async function recoverHandoff(sessionId, scope) {
		if (!scope || scope !== handoffAuthority || sessionId !== activeMainId(ctx)) return;
		const ref = handoffRefs.get(sessionId);
		if (!ref) return;
		const start = authorityEpoch;
		const isCurrent = () => start === authorityEpoch && handoffRefs.get(sessionId) === ref;
		function clearRef() {
			handoffRefs.delete(sessionId);
			persistHandoffRefs();
			setHandoffNotice(sessionId, { sessionId, error: 'chatHandoffExpired' });
		}
		if (ref.expiresAt <= Date.now()) return clearRef();
		setHandoffNotice(sessionId, { ...ref, restoring: true });
		try {
			const result = await requestHandoff({ action: 'recover', sessionId, receiptId: ref.receiptId });
			if (!isCurrent()) return;
			const v = handoffValue(result);
			if (!v || v.sessionId !== sessionId) {
				if (result?.ok) return clearRef();
				setHandoffNotice(sessionId, { ...ref, error: 'chatHandoffRestoreFailed' });
				return;
			}
			setHandoffNotice(sessionId, { sessionId, sourceSessionId: v.sourceSessionId, brief: v.brief,
				complete: v.complete, hasExcerpt: v.hasExcerpt, canRecover: true, manual: true });
		} catch {
			if (isCurrent()) setHandoffNotice(sessionId, { ...ref, error: 'chatHandoffRestoreFailed' });
		}
	}
	return {
		current, savedMode, select, remember, authorizeHandoff, handoffNotice,
		continueInWork(sourceId, scope) {
			if (!handoffRequests.has(sourceId))
				handoffRequests.set(sourceId, handoff(sourceId, scope).finally(() => handoffRequests.delete(sourceId)));
			return handoffRequests.get(sourceId);
		},
		recoverHandoff(sessionId, scope) {
			if (!recoveryRequests.has(sessionId))
				recoveryRequests.set(sessionId, recoverHandoff(sessionId, scope).finally(() => recoveryRequests.delete(sessionId)));
			return recoveryRequests.get(sessionId);
		},
		openHandoffSession(from, to, scope) {
			if (!scope || scope !== handoffAuthority || activeMainId(ctx) !== from || !validDotId(to)) return;
			return ctx.get('uiWorkspace')?.openSession(to);
		},
		subscribeHandoff(listener) {
			handoffListeners.add(listener);
			return () => handoffListeners.delete(listener);
		},
	};
}

function useHandoffScope(snapshot, modes) {
	const value = snapshot.value;
	const candidate = 'owner:' + value?.chatHandoffScope;
	const scope = snapshot.phase === 'ready' && value?.capabilities?.chatHandoff === true
		? (verifiedHandoffScope(candidate) ? candidate : 'temporary-owner')
		: null;
	useEffect(() => {
		if (snapshot.phase === 'ready') modes.authorizeHandoff(scope);
		else if (snapshot.phase === 'offline') modes.authorizeHandoff(undefined);
	}, [modes, snapshot.phase, scope]);
	return scope;
}

function HandoffPreview({ sessionId, scope, modes, t, header = false }) {
	const row = useSyncExternalStore(modes.subscribeHandoff, () => modes.handoffNotice(sessionId, scope));
	const [open, setOpen] = useState(false), [feedback, setFeedback] = useState('');
	const container = useRef(null), trigger = useRef(null), excerptPane = useRef(null), originalButton = useRef(null), restoringFocus = useRef(false);
	const panelId = 'pp-handoff-' + sessionId;
	usePopoverDismiss(open, container, trigger, setOpen);
	useEffect(() => { setOpen(false); setFeedback(''); restoringFocus.current = false; }, [sessionId, scope]);
	useEffect(() => {
		if (open && restoringFocus.current && row?.brief) {
			restoringFocus.current = false;
			(excerptPane.current ?? originalButton.current ?? trigger.current)?.focus();
		}
	}, [open, row?.brief]);
	if (!row) return null;
	async function copy() {
		try {
			await globalThis.navigator.clipboard.writeText(row.brief);
			setFeedback('chatHandoffCopied');
		} catch { setFeedback('chatHandoffCopyFailed'); }
	}
	async function navigate(id) {
		try { await modes.openHandoffSession(sessionId, id, scope); }
		catch { setFeedback('chatHandoffFailed'); }
	}
	const stateText = row.brief
		? row.complete ? (row.manual ? 'chatHandoffManual' : 'chatHandoffFilled') : 'chatHandoffIncomplete'
		: null;
	// Hide the machine identifier in the visible excerpt. The original draft and
	// explicit copy still carry the untouched source reference.
	const lines = row.brief?.split('\n') ?? [];
	if (row.sourceSessionId) {
		const index = row.complete ? 1 : 3;
		if ([`原会话 ID：${row.sourceSessionId}`, `Original session ID: ${row.sourceSessionId}`].includes(lines[index]))
			lines.splice(index, 1);
		if (!row.complete && lines[0]?.startsWith('⚠️ ')) lines[0] = lines[0]
			.replace(`（ID：${row.sourceSessionId}）`, '').replace(` (ID: ${row.sourceSessionId})`, '');
	}
	const visibleText = row.brief && (row.complete || row.hasExcerpt) ? lines.join('\n') : '';
	return jsxs('div', { ref: container, className: 'pp-handoff' + (header ? ' pp-handoff-header' : ''), children: [
		jsxs('button', { ref: trigger, type: 'button', className: 'pp-handoff-trigger', 'aria-expanded': open, 'aria-controls': panelId,
			'aria-label': t('chatHandoffPreview'), onClick: () => { setFeedback(''); setOpen(!open); },
			children: [icon('panel'), jsx('span', { children: t('chatHandoffPreview') }),
				!header && jsx('small', { children: t(row.brief ? (row.complete ? 'chatHandoffAvailable' : 'chatHandoffReadOriginal') : 'chatHandoffFrom') }), icon('down')] }),
		open && jsxs('section', { id: panelId, 'aria-label': t('chatHandoffPreview'),
			className: header ? 'pp-handoff-card pp-mode-popover pp-hud-panel' : 'pp-handoff-card', children: [
				stateText && jsx('p', { className: 'pp-handoff-note', children: t(stateText) }),
				visibleText && jsx('pre', { ref: excerptPane, className: 'pp-handoff-excerpt', tabIndex: 0,
					'aria-label': t('chatHandoffFrom'), children: visibleText }),
				jsxs('div', { className: 'pp-handoff-actions', children: [
					visibleText && jsx('button', { type: 'button', className: 'pp-handoff-action', onClick: () => void copy(), children: t('chatHandoffCopy') }),
					row.brief && row.sourceSessionId && row.sourceSessionId !== sessionId && jsx('button', { ref: originalButton, type: 'button',
						className: 'pp-handoff-action' + (row.complete ? '' : ' pp-action-primary'),
						onClick: () => void navigate(row.sourceSessionId), children: t('chatHandoffOpenSource') }),
					row.brief && (row.complete || row.hasExcerpt) && row.sessionId !== sessionId && jsx('button', { type: 'button', className: 'pp-handoff-action',
						onClick: () => void navigate(row.sessionId), children: t('chatHandoffOpenWork') }),
					row.receiptId && !row.brief && jsx('button', { type: 'button', className: 'pp-handoff-action', disabled: row.restoring,
						onClick: () => { restoringFocus.current = true; void modes.recoverHandoff(row.sessionId, scope); },
						children: t(row.restoring ? 'chatHandoffRestoring' : 'chatHandoffRestore') }),
				] }),
				row.brief && !row.canRecover && jsx('p', { className: 'pp-handoff-note', children: t('chatHandoffTemporary') }),
				(row.error || feedback) && jsx('p', { className: 'pp-handoff-note', role: 'status', children: t(row.error || feedback) }),
			] }),
	] });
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
		if (!result?.ok) throw result?.error ?? new Error('Dot unavailable');
		return result.value;
	}
	function openDot(read) {
		opening ??= (async () => {
			const value = await read();
			if (!validDotId(value?.dotSessionId)) throw new Error('Invalid Dot session');
			publish(value.dotSessionId);
			const workspace = ctx.get('uiWorkspace');
			if (typeof workspace?.openSession !== 'function') throw new Error('Dot navigation unavailable');
			await workspace.openSession(value.dotSessionId);
			return value.dotSessionId;
		})().finally(() => { opening = undefined; });
		return opening;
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
		open(sessionId) {
			return openDot(() => {
				const rows = ctx.get('sessions')?.list.getSnapshot().byId ?? {};
				sessionId ??= Object.values(rows).find((row) => row.retainedBy?.mainView)?.id;
				return request(sessionId ? { sessionId } : {});
			});
		},
		recreateIncompatible: () => openDot(() => request({ action: 'recreateIncompatible' })),
		async handoff(sessionId) {
			const response = await request({ action: 'handoff', sessionId });
			if (activeMainId(ctx) !== sessionId) return { reason: 'source-unavailable' };
			if (!response?.accepted) return response ?? { reason: 'source-unavailable' };
			if (!validDotId(response.dotSessionId)) throw new Error('Invalid Dot session');
			publish(response.dotSessionId);
			await ctx.get('uiWorkspace').openSession(response.dotSessionId);
			return response;
		},
		sendFenced: (sessionId, fields, current) => id === sessionId && current()
			? request({ action: 'sendFenced', sessionId, ...fields }, AbortSignal.timeout(8000))
			: { accepted: false, reason: 'binding-changed' },
		deliveryStatus: (sessionId, requestId) => request({ action: 'deliveryStatus', sessionId, requestId }, AbortSignal.timeout(4000)),
		turnAction: (sessionId, action, fields) => request({ ...fields, sessionId, action },
			action === 'stopTurn' ? AbortSignal.timeout(8000) : undefined),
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

// The host owns the resident composer and has no placeholder-only extension hook.
// Match its stock editable hero prompt; preserve workspace, blocked and command hints.
function adaptHeroPlaceholder(hero, original, replacement) {
	let editor;
	let text;
	let composerBar;
	function restoreEditor() {
		if (editor?.getAttribute('aria-label') === replacement) {
			const current = editor.getAttribute('data-placeholder');
			if (current) editor.setAttribute('aria-label', current);
			else editor.removeAttribute('aria-label');
		}
		editor = undefined;
	}
	function restoreText() {
		if (text?.data === replacement) text.data = original;
		text = undefined;
	}
	const options = { subtree: true, childList: true, characterData: true, attributes: true,
		attributeFilter: ['data-placeholder', 'data-phase', 'contenteditable', 'aria-disabled', 'aria-label'] };
	function sync() {
		const nextBar = hero.querySelector(':scope > [data-slot="conversation.composer.bar"]');
		if (nextBar !== composerBar) {
			composerBar = nextBar;
			observer.disconnect();
			observer.observe(composerBar ?? hero, options);
			if (composerBar) observer.observe(hero, { childList: true });
		}
		const card = composerBar?.querySelector('[data-composer-card]');
		const input = card?.querySelector('[contenteditable="true"][data-phase="plain"]:not([aria-disabled="true"])');
		if (input?.getAttribute('data-placeholder') !== original) {
			restoreEditor();
			restoreText();
		} else {
			if (editor !== input) restoreEditor();
			if (input.getAttribute('aria-label') === original) {
				editor = input;
				editor.setAttribute('aria-label', replacement);
			}
			const hint = card.querySelector('[data-composer-placeholder]');
			const node = hint?.childNodes.length === 1 ? hint.firstChild : null;
			if (text !== node) restoreText();
			if (node?.nodeType === 3 && node.data === original) {
				text = node;
				text.data = replacement;
			}
		}
		observer.takeRecords();
	}
	// Reconcile the editor hints in a microtask before the next interaction.
	const scheduler = createFrameScheduler(undefined, sync);
	const observer = new MutationObserver(scheduler.schedule);
	sync();
	return () => {
		scheduler.cancel();
		observer.disconnect();
		restoreEditor();
		restoreText();
	};
}

function BlankModes({ sessionId, sessionOpen, modes, dot, status, t, fillComposer }) {
	const snapshot = useSyncExternalStore(status.watch, status.getSnapshot);
	const handoffScope = useHandoffScope(snapshot, modes);
	const handoffPreview = useSyncExternalStore(modes.subscribeHandoff, () => modes.handoffNotice(sessionId, handoffScope));
	const [preset, setPreset] = useState(() => modes.current(sessionId));
	const [lastWorkPreset, setLastWorkPreset] = useState(() =>
		preset && preset !== 'pp-chat' ? preset : 'pp-build',
	);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState('');
	const [draftNotice, setDraftNotice] = useState(null);
	const active = useRef(false);
	const initial = useRef(false);
	const dock = useRef(null);
	useEffect(() => {
		const locked = pending || (!preset && !error);
		if (!locked) return;
		const card = dock.current?.closest(HOST_DOM.composerHero)?.querySelector(HOST_DOM.composerCard);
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
		setDraftNotice(null);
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
	useEffect(() => {
		if (!sessionOpen || !preset || pending) return;
		const hero = dock.current?.closest('[class*="_composerHero"]');
		if (hero) return adaptHeroPlaceholder(hero, t('nativeHeroPlaceholder'), t(work ? 'workHeroPlaceholder' : 'chatHeroPlaceholder'));
	}, [sessionOpen, preset, pending, work, t]);

	const workPreset = work ? preset : lastWorkPreset;
	const workReadonly = readonlyPresets.has(workPreset);
	const workLabel = t(workPreset);
	const shortWorkLabel = workReadonly ? workLabel.replace(/^只读[ ·：:]*/, '') : workLabel;
	const suggestions = work
		? [['workPromptPlan', 'workExamplePlan'], ['workPromptTest', 'workExampleFix'], ['workPromptRead', 'workExampleReview']]
		: [['chatPromptRead', 'chatExampleProject'], ['chatPromptCompare', 'chatExampleError'], ['chatPromptOptions', 'chatExampleOptions']];
	function insertExample(key) {
		let draftPresent = false;
		const inserted = fillComposer(t(key), {
			expectedSessionId: sessionId,
			requireEmpty: true,
			onDraftPresent: () => { draftPresent = true; },
		});
		setDraftNotice(draftPresent ? { key, copy: '' } : null);
		setError(inserted || draftPresent ? '' : 'modePromptFailed');
	}
	async function copyExample(notice) {
		let copy;
		try {
			await navigator.clipboard.writeText(t(notice.key));
			copy = 'modeExampleCopied';
		} catch {
			copy = 'modeExampleCopyFailed';
		}
		setDraftNotice(current => current === notice ? { ...notice, copy } : current);
	}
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
		className: 'pp-mode-dock pp-ui-preview',
		'data-pp-ui-mode': preset === 'pp-chat' ? 'chat' : work ? 'work' : 'pending',
		'data-pp-ui-readonly': String(readonlyPresets.has(preset)),
		ref: dock,
		children: [
			jsxs('div', {
				className: 'pp-mode-segment',
				role: 'group',
				'aria-label': t('sessionMode'),
				ref: menuContainer,
				children: [
					jsxs('button', {
						type: 'button',
						disabled: pending,
						'aria-pressed': preset === 'pp-chat',
						'data-pp-mode': 'chat',
						onClick: () => {
							setMenu(false);
							void choose('pp-chat', true);
						},
						title: t('readonlyBadge'),
						children: t('chatMode'),
					}),
					jsxs('button', {
						type: 'button',
						disabled: pending,
						'aria-pressed': work,
						'data-pp-mode': 'work',
						onClick: () => void choose(workPreset, true),
						children: t('workMode'),
					}),
					work && jsxs('button', {
						type: 'button',
						ref: menuTrigger,
						disabled: pending,
						'aria-expanded': menu,
						'aria-label': t('workMenu') + ': ' + workLabel,
						title: workLabel,
						onClick: () => setMenu(!menu),
						children: [
							jsx('span', { className: 'pp-work-preset-label', children: shortWorkLabel }),
							workReadonly && jsx('small', { className: 'pp-work-access', children: t('readonlyBadge') }),
							icon('down'),
						],
					}),
					work && menu &&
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
			jsx('div', {
				className: 'pp-suggestions',
				role: 'group',
				'aria-label': t('modeExamples'),
				children: suggestions.map(([key, label]) => jsxs('button', {
					type: 'button',
					className: 'pp-pill',
					disabled: pending || !preset,
					onClick: () => insertExample(key),
					title: t(key),
					children: [t(label), jsx('span', { 'aria-hidden': true, children: '→' })],
				}, key)),
			}),
			(draftNotice || handoffPreview) && jsxs('div', {
				className: 'pp-draft-notice',
				children: [
					draftNotice && jsxs('div', { children: [
						jsxs('small', { role: 'status', children: [t('modeDraftKept'), draftNotice.copy ? ' ' + t(draftNotice.copy) : ''] }),
						jsx('button', { className: 'pp-pill', type: 'button', onClick: () => void copyExample(draftNotice), children: t('modeCopyExample') }),
						draftNotice.copy === 'modeExampleCopyFailed' && jsx('small', { style: { userSelect: 'text' }, children: t(draftNotice.key) }),
					] }),
					handoffPreview && jsx(HandoffPreview, { sessionId, scope: handoffScope, modes, t }),
				],
			}),
			error && jsx('small', { role: 'alert', style: ui.error, children: t(error) }),
		],
	});
}

// Dot uses the native SessionInput and native queue; no second message inbox.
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
	const [failed, setFailed] = useState('');
	const [attempt, setAttempt] = useState(0);
	const [confirm, setConfirm] = useState(false);
	const [creating, setCreating] = useState(false);
	const [createError, setCreateError] = useState('');
	const creatingRef = useRef(false);
	const cancelButton = useRef(null), startButton = useRef(null), confirmButton = useRef(null), returnFocus = useRef(false);
	useEffect(() => {
		let active = true;
		void dot.open().catch(error => {
			if (active) setFailed(error?.code === 'powerpack/dot-archive-incompatible' ? 'dotArchive' :
				error?.code === 'powerpack/dot-owner-required' ? 'dotOwner' : 'dotUnavailable');
		});
		return () => {
			active = false;
		};
	}, [dot, attempt]);
	useEffect(() => {
		if (confirm) cancelButton.current?.focus();
		else if (returnFocus.current) { returnFocus.current = false; startButton.current?.focus(); }
	}, [confirm]);
	useEffect(() => {
		if (confirm && createError && !creating) confirmButton.current?.focus();
	}, [confirm, createError, creating]);
	async function recreate() {
		if (creatingRef.current) return;
		creatingRef.current = true;
		setCreating(true);
		setCreateError('');
		try { await dot.recreateIncompatible(); }
		catch (error) {
			setCreateError(error?.code === 'powerpack/dot-owner-required' ? 'dotOwner' : 'dotStartFreshFailed');
		} finally { creatingRef.current = false; setCreating(false); }
	}
	if (!failed) return jsx('p', { className: 'pp-dot-loading-text', role: 'status', children: t('dotOpening') });
	const archive = failed === 'dotArchive';
	const confirming = archive && confirm;
	function cancel() {
		if (creating) return;
		returnFocus.current = true;
		setConfirm(false);
		setCreateError('');
	}
	function retry() {
		setFailed('');
		setConfirm(false);
		setCreateError('');
		setAttempt((value) => value + 1);
	}
	return jsxs('section', { className: 'pp-dot-recovery-card', 'aria-labelledby': 'pp-dot-recovery-title',
		onKeyDown: (event) => {
			if (confirming && !creating && event.key === 'Escape' && !event.isComposing) {
				event.preventDefault();
				event.stopPropagation();
				cancel();
			}
		}, children: [
			jsx('span', { className: 'pp-dot-recovery-emblem', children: icon(archive ? 'panel' : 'chat') }),
			jsx('h2', { id: 'pp-dot-recovery-title', children: t(confirming ? 'dotStartFreshTitle' : archive ? 'dotArchiveTitle' : 'dotUnavailableTitle') }),
			jsx('p', { className: 'pp-dot-recovery-context', role: 'alert', children: t(failed) }),
			confirming && jsxs('dl', { className: 'pp-dot-recovery-facts', children: [
				jsxs('div', { children: [jsx('dt', { children: t('dotArchiveHistoryLabel') }), jsx('dd', { children: t('dotArchiveHistoryValue') })] }),
				jsxs('div', { children: [jsx('dt', { children: t('dotArchiveMemoryLabel') }), jsx('dd', { children: t('dotArchiveMemoryValue') })] }),
			] }),
			createError && jsx('p', { className: 'pp-dot-recovery-context', role: 'alert', children: t(createError) }),
			jsxs('div', { className: 'pp-dot-recovery-actions', children: confirming ? [
				jsx('button', { type: 'button', className: 'pp-handoff-action', ref: cancelButton, disabled: creating, onClick: cancel, children: t('cancel') }),
				jsx('button', { type: 'button', className: 'pp-handoff-action pp-action-primary', ref: confirmButton, disabled: creating,
					'aria-busy': creating, onClick: () => void recreate(),
					children: t(creating ? 'dotStartFreshCreating' : 'dotStartFreshConfirm') }),
			] : [
				jsx('button', { type: 'button', className: 'pp-handoff-action', disabled: creating, onClick: retry, children: t('dotRetry') }),
				archive && jsx('button', { type: 'button', className: 'pp-handoff-action pp-action-primary', ref: startButton,
					onClick: () => setConfirm(true), children: t('dotStartFresh') }),
			] }),
		] });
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
	task.status === 'dropped' ? 'dropped' : task.verified
		? 'passed'
		: task.status === 'changes_requested'
			? task.status
			: task.status === 'completed'
				? 'unverified'
				: 'pending';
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
function dotNativeSendButton(target) {
	const button = target?.closest?.('button[type="button"]');
	return button && !button.disabled && [...button.classList].some(name => /(?:^|_)primary(?:_|$)/.test(name)) &&
		button.querySelector('svg[viewBox="0 0 16 16"] path') && !button.querySelector('svg rect, svg circle');
}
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
function startFencedDotSend({ native, fence, current, send, recover, confirm, register, drop, lookup }) {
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
	// Newer hosts publish a native echo only after admission. Keep a local
	// visual seat meanwhile; this does not accept or resend the message.
	const echoed = (session.getSnapshot?.()?.pendingSubmissions ?? []).some(row => row.requestId === requestId);
	const submittedAt = register?.(requestId, echoed ? null : text);
	// Admission is detached for each independent native submission.
	void (async () => {
		try {
			const result = await send({ instanceId: fence.instanceId, turn: fence.turn, requestId, text, submittedAt });
			if (result?.accepted === true) {
				if ((result.mode === 'queue' && fence.turn !== null) || result.mode === 'existing') {
					receipt.abandon?.();
					if (result.mode === 'queue') drop?.(requestId);
				}
				confirm(requestId); return;
			}
			if (result?.accepted !== false) throw new Error('Dot delivery not confirmed');
			if (!observed) { receipt.abandon?.(); drop?.(requestId); recover(text, 'send-rejected', requestId); }
		} catch {
			if (observed) return;
			// Keep the native echo in place until the exact occurrence is found.
			recover(text, 'send-uncertain', requestId, receipt.abandon);
			if (await lookup?.(requestId) === 'queued') {
				drop?.(requestId);
				if (fence.turn !== null) receipt.abandon?.();
			}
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
	const order = new Map(), placeholders = new Map();
	const publish = () => { for (const listener of listeners) listener(); };
	return {
		get: id => rows.get(id) ?? empty,
		submittedAt: requestId => order.get(requestId),
		placeholders: id => placeholders.get(id) ?? new Map(),
		register(requestId, id, text) {
			submittedAt = Math.max(Date.now(), submittedAt + 1);
			order.set(requestId, submittedAt);
			if (text !== null && id) {
				if (!placeholders.has(id)) placeholders.set(id, new Map());
				placeholders.get(id).set(requestId, { text, label: 'dotSending' });
				publish();
			}
			return submittedAt;
		},
		drop(id, requestId) { if (placeholders.get(id)?.delete(requestId)) publish(); },
		subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
		add(id, text, status, requestId, dismiss) {
			const placeholder = placeholders.get(id)?.get(requestId);
			if (placeholder && status === 'send-uncertain') placeholder.label = 'dotSendUncertain';
			rows.set(id, [...(rows.get(id) ?? []), { uid: ++seq, text, status, requestId, dismiss }]);
			publish();
		},
		confirm(id, requestId) {
			const pending = rows.get(id) ?? [];
			const remaining = pending.filter(row => row.requestId !== requestId);
			const placeholder = placeholders.get(id)?.get(requestId);
			if (!placeholder && remaining.length === pending.length) return;
			if (placeholder) placeholder.label = 'dotReceived';
			rows.set(id, remaining);
			publish();
		},
		remove(id, entry) { rows.set(id, (rows.get(id) ?? []).filter(row => row !== entry)); entry.dismiss?.(); placeholders.get(id)?.delete(entry.requestId); publish(); },
		clear() { rows.clear(); placeholders.clear(); order.clear(); publish(); },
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
// Reorder Dot's sends within the native transcript.
function bindDotBubbleOrder(native, id, recovery, doc, t) {
	const { session } = native.binding;
	const transcript = native.conversation?.target?.('chat');
	const inbox = session.projections?.faceOf?.('inbox');
	if (!transcript || !inbox) return;
	const changed = new Map(), local = new Map();
	const waiting = doc.createElement('div');
	waiting.className = 'pp-dot-ellipsis';
	waiting.textContent = '…';
	waiting.setAttribute('role', 'status');
	waiting.setAttribute('aria-label', t('dotAwaitingReply'));
	function reset() {
		for (const [row, previous] of changed) row.style.order = previous;
		changed.clear();
	}
	function update() {
		const column = doc.querySelector(HOST_DOM.sessionChatFlow(id));
		const chat = transcript.getSnapshot();
		if (!column || !chat) { waiting.remove(); reset(); return; }
		const flow = column.querySelector(HOST_DOM.chatFlowSlot) ?? column;
		const rows = [...flow.children].filter(row => row !== waiting && !row.hasAttribute('data-pp-dot-placeholder'));
		const present = new Set();
		const orders = new Map();
		const observed = new Set();
		const awaiting = new Set(recovery.get(id).map(row => row.requestId).filter(Boolean));
		const turn = dotOpenTurn(native);
		let showWaiting = Boolean(session.getSnapshot()?.running && Number.isSafeInteger(turn));
		for (const key of chat.order) {
			const node = chat.nodes.get(key);
			if (showWaiting && node?.kind === 'assistant-step' && node.data.turn === turn &&
				node.data.blocks.some(block => block.kind === 'text' ? block.text.trim() : block.kind !== 'reasoning' && block.kind !== 'tool-call'))
				showWaiting = false;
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
			if (node?.data?.source?.kind === 'user') {
				present.add(node.data.source.rpcId);
				orders.set(row, read(node.data.source));
			}
		}
		// Native history may commit on a different React render from its echo.
		// Only associate seats once the native projection and DOM agree.
		if (echoes.length === pending.length && echoes.every((row, index) =>
			row.hasAttribute('data-submission-echo') === ('requestId' in pending[index]) &&
			row.hasAttribute('data-pending-steering') === (pending[index].placement !== 'transcript'))) {
			echoes.forEach((row, index) => {
				const item = pending[index];
				const id = item.requestId ?? item.source?.rpcId;
				present.add(id);
				orders.set(row, recovery.submittedAt(id) ?? read(item.source));
			});
		}
		for (const item of inbox.getSnapshot()?.['next-turn'] ?? []) {
			if (item.source?.kind === 'user') present.add(item.source.rpcId);
		}
		const staged = recovery.placeholders(id);
		for (const [key, row] of local) {
			if (!staged.has(key) || present.has(key)) { row.remove(); local.delete(key); }
		}
		for (const [key, { text, label }] of staged) {
			if (present.has(key)) { recovery.drop(id, key); continue; }
			let row = local.get(key);
			if (!row) {
				row = doc.createElement('div');
				row.dataset.ppDotPlaceholder = '';
				const bubble = doc.createElement('span');
				bubble.className = 'pp-user';
				bubble.textContent = text;
				row.append(bubble);
				local.set(key, row);
			}
			const bubble = row.firstElementChild;
			bubble.setAttribute('aria-busy', String(label === 'dotSending'));
			bubble.title = t(label);
			if (row.parentNode !== flow) flow.append(row);
			rows.push(row);
			orders.set(row, recovery.submittedAt(key));
		}
		if (!showWaiting) waiting.remove();
		else if (flow.lastElementChild !== waiting) flow.append(waiting);
		const sorted = dotOrderedRows(rows, row => orders.get(row));
		reset();
		if (sorted !== rows) sorted.forEach((row, index) => {
			changed.set(row, row.style.order);
			row.style.order = String(index + 1);
		});
	}
	const host = doc.querySelector(HOST_DOM.sessionContainer(id));
	if (!host) return;
	let active = true, scheduled = false;
	const schedule = () => {
		if (scheduled) return;
		scheduled = true;
		queueMicrotask(() => { scheduled = false; if (active) update(); });
	};
	const observer = new MutationObserver(schedule);
	const subscriptions = [recovery, session, transcript, native.conversation.openTurn].map(store => store?.subscribe?.(schedule));
	observer.observe(host, { subtree: true, childList: true });
	update();
	return () => {
		active = false; observer.disconnect(); reset(); waiting.remove();
		for (const off of subscriptions) off?.();
		for (const row of local.values()) row.remove();
	};
}
function DotNativeSend({ ctx, dot, status, recovery, scopedSessionId, useSession }) {
	const id = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (!id || scopedSessionId !== id) return null;
	return jsx(ActiveDotNativeSend, { ctx, dot, status, recovery, id, useSession }, id);
}
function ActiveDotNativeSend({ ctx, dot, status, recovery, id, useSession }) {
	const running = useSession(s => s.running);
	const anchor = useRef(null);
	useEffect(() => { if (running) status.nudge?.(); }, [status, id, running]);
	useEffect(() => {
		const card = anchor.current?.closest('[data-composer-card]');
		const native = dotNativeContext(ctx, dot, id);
		if (!card || !native) return;
		let composingUntil = 0;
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
				register: (key, text) => recovery.register(key, id, text),
				drop: key => recovery.drop(id, key),
				recover: (...fields) => { if (dot.getSnapshot() === id) recovery.add(id, ...fields); },
				lookup: requestId => reconcileDotSend(dot, recovery, id, requestId),
				confirm: requestId => recovery.confirm(id, requestId) })) return true;
			// No safe fence, or attachment/reference serialization: native Queue
			// performs the complete original admission, not a second send.
			n.editor.submit('queue', source); return true;
		}
		function onClick(event) {
			if (!event.defaultPrevented && dotNativeSendButton(event.target)) route(event, 'click');
		}
		function onKey(event) {
			if (event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 || Date.now() < composingUntil ||
				event.key !== 'Enter' || event.shiftKey || event.altKey || (event.ctrlKey && event.metaKey) ||
				!event.target?.closest?.('[contenteditable="true"], textarea')) return;
			route(event, 'enter', event.ctrlKey || event.metaKey);
		}
		function compositionEnd() { composingUntil = Date.now() + 20; }
		card.addEventListener('click', onClick, true); card.addEventListener('keydown', onKey, true);
		card.addEventListener('compositionend', compositionEnd, true);
		return () => { card.removeEventListener('click', onClick, true);
			card.removeEventListener('keydown', onKey, true); card.removeEventListener('compositionend', compositionEnd, true); };
	}, [ctx, dot, status, recovery, id]);
	return jsx('span', { ref: anchor, hidden: true, 'data-pp-dot-control': '' });
}
function DotTurnDock({ ctx, dot, status, recovery, scopedSessionId, useSession, useInput, inputActions, t }) {
	const id = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (!id || scopedSessionId !== id) return null;
	return jsx(ActiveDotTurnDock, { ctx, dot, status, recovery, id, useSession, useInput, inputActions, t }, id);
}
function ActiveDotTurnDock({ ctx, dot, status, recovery, id, useSession, useInput, inputActions, t }) {
	const nativeSession = useSession(s => s), running = nativeSession?.running, input = useInput(s => s);
	const entries = useSyncExternalStore(recovery.subscribe, () => recovery.get(id));
	const { value } = useSyncExternalStore(status.subscribe, status.getSnapshot);
	const delivery = value?.dotDelivery;
	const instanceId = delivery?.sessionId === id ? delivery.instanceId : null;
	const anchor = useRef(null), busy = useRef(false);
	const [pending, setPending] = useState(false), [error, setError] = useState('');
	const native = dotNativeContext(ctx, dot, id);
	const binding = native?.binding;
	useLayoutEffect(() => {
		if (native && anchor.current) return bindDotBubbleOrder(native, id, recovery, anchor.current.ownerDocument, t);
	}, [binding, id, recovery, t]);
	const turnSource = native?.conversation?.openTurn;
	const turn = useSyncExternalStore(turnSource ? listener => turnSource.subscribe(listener) : noSubscription,
		turnSource ? () => turnSource.getSnapshot() : emptySnapshot);
	const hasTurn = running && Number.isSafeInteger(turn);
	const disabled = pending || !instanceId;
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
				remove: (itemId, expectedText) => dot.turnAction(id, 'withdrawQueue', { itemId, expectedText, instanceId }),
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
	async function controlTurn(action, itemId) {
		const n = dotNativeContext(ctx, dot, id);
		if (!hasTurn || disabled || busy.current || n?.binding !== binding || dotOpenTurn(n) !== turn) return;
		const failure = action === 'stopTurn' ? 'dotStopUnconfirmed' : 'dotQueueChanged';
		busy.current = true; setPending(true); setError('');
		try {
			const reply = await dot.turnAction(id, action, { itemId, turn, instanceId });
			if (!reply?.accepted) setError(failure);
		} catch { setError(failure); }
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
		hasTurn && jsx('button', { type: 'button', disabled, onClick: () => void controlTurn('stopTurn'), children: t('stop') }),
		last && hasTurn && jsx('button', { type: 'button', disabled, onClick: () => void controlTurn('promoteQueue', last.id), children: t('dotPromote') }),
		last && dotQueueText(last) !== null && jsx('button', { type: 'button', title: 'Alt+Up', disabled: disabled || input.phase !== 'plain', onClick: () => void withdraw(), children: t('dotWithdraw') }),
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
function SessionHud({ useSession, useSessions, scopedSessionId, status, t, fillComposer, modes }) {
	const blank = useSession((session) => session?.blank);
	const preset = useSessions((sessions) => sessions.byId[scopedSessionId]?.projectionValues?.agentPreset);
	if (!scopedSessionId || blank !== false) return null;
	return jsx(ActiveHud, { scopedSessionId, preset, status, t, fillComposer, modes }, scopedSessionId);
}

function ActiveHud({ scopedSessionId, preset, status, t, fillComposer, modes }) {
	const visible = useSyncExternalStore(watchVisibility, visibilitySnapshot, () => false);
	const subscribe = useMemo(
		() => (listener) => status.subscribeHud(scopedSessionId, listener),
		[status, scopedSessionId],
	);
	const snapshot = useSyncExternalStore(visible ? subscribe : noSubscription, status.getSnapshot);
	const handoffScope = useHandoffScope(snapshot, modes);
	const handoffPreview = useSyncExternalStore(modes.subscribeHandoff, () => modes.handoffNotice(scopedSessionId, handoffScope));
	const [panel, setPanel] = useState('');
	const [insertFeedback, setInsertFeedback] = useState('');
	const [handoffPending, setHandoffPending] = useState(false);
	const [handoffFailed, setHandoffFailed] = useState(false);
	const root = useRef(null);
	const trigger = useRef(null);
	usePopoverDismiss(Boolean(panel), root, trigger, () => setPanel(''));
	const value = snapshot.value;
	const session =
		value?.sessions?.find(({ id }) => id === scopedSessionId) ??
		(value?.hudSession?.id === scopedSessionId ? value.hudSession : null);
	const selectedPreset = session?.preset ?? preset;
	const readonly = readonlyPresets.has(selectedPreset);
	const canHandoff = selectedPreset === 'pp-chat' && value?.capabilities?.chatHandoff === true;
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
		tasks.some(({ status }) => !['completed', 'cancelled', 'dropped'].includes(status));
	const shown = (panel === 'watermark' && showWatermark) || (panel === 'swarm' && showSwarm);
	useEffect(() => {
		if (panel && !shown) setPanel('');
	}, [shown, panel]);
	if (!readonly && !showSwarm && !showWatermark && !handoffPreview) return null;
	async function continueInWork() {
		if (handoffPending) return;
		setHandoffPending(true);
		setHandoffFailed(false);
		try { await modes.continueInWork(scopedSessionId, handoffScope); }
		catch { setHandoffFailed(true); }
		finally { setHandoffPending(false); }
	}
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
			canHandoff && jsx('button', { type: 'button', className: 'pp-pill', disabled: handoffPending,
				onClick: () => void continueInWork(), children: t('continueInWork') }),
			handoffFailed && jsx('small', { role: 'alert', children: t('chatHandoffFailed') }),
			handoffPreview && jsx(HandoffPreview, { sessionId: scopedSessionId, scope: handoffScope, modes, t, header: true }),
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
function assistantWhale(size) {
	let FishLogo;
	try { FishLogo = require('@deepseek-ai/dsh-client-ui-primitives').FishLogo; } catch {}
	return FishLogo ? jsx(FishLogo, { size }) : icon('spark');
}
function AssistantIdentity({ ctx, dot, scopedSessionId, t }) {
	const id = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	if (!id || id !== scopedSessionId) return null;
	return jsx(AssistantPixelHeader, { ctx, dot, id, t }, id);
}
function AssistantPixelHeader({ ctx, dot, id, t }) {
	const anchor = useRef(null);
	const [pose, setPose] = useState('idle');
	const [compact, setCompact] = useState(false);
	useEffect(() => {
		const el = anchor.current, doc = el?.ownerDocument;
		if (!doc) return;
		const getChat = () => doc.querySelector(HOST_DOM.sessionContent(id));
		const scope = doc.body;
		if (!scope) return;
		let lastTurn = -1, pending = false, timer, reset, session, off;
		let observedChat, observedHeader, observedParents = [];
		function observeChat(chat, header) {
			const parents = [];
			// A native tab can remove a wrapper around the entire conversation.
			for (let parent = chat?.parentElement; parent; parent = parent.parentElement) {
				parents.push(parent);
				if (parent === scope) break;
			}
			if (chat === observedChat && header === observedHeader &&
				parents.length === observedParents.length && parents.every((parent, index) => parent === observedParents[index])) return;
			observedChat = chat; observedHeader = header; observedParents = parents;
			observer.disconnect();
			observer.observe(chat ?? scope, { childList: true, subtree: true });
			for (const parent of parents) observer.observe(parent, { childList: true });
			if (header) observer.observe(header, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected'] });
		}
		const onChange = () => {
			const candidate = getChat();
			const chat = candidate?.isConnected ? candidate : null;
			const header = el.closest('header');
			observeChat(chat, header);
			if (!chat) return;
			// DSH keeps Chat as the first tab. Use its native action to update
			// both the displayed view and DSH's saved view for this session.
			const chatTab = header?.querySelector(HOST_DOM.conversationTabs);
			if (chatTab?.getAttribute('aria-selected') === 'false' && !chatTab.getClientRects().length)
				chatTab.click();
			const native = dotNativeContext(ctx, dot, id);
			const transcript = native?.conversation?.target?.('chat')?.getSnapshot();
			setCompact(Boolean(transcript?.order.some(key => ['user', 'steering', 'assistant-step'].includes(transcript.nodes.get(key)?.kind))
				|| chat.querySelector(HOST_DOM.chatFlowMessages)));
			const next = native?.binding.session;
			if (next !== session) {
				off?.(); session = next; off = session?.subscribe?.(onChange);
			}
			const rows = [...chat.querySelectorAll(HOST_DOM.turnProcessButtons)];
			const row = rows.reduce((best, el) => !best || Number(el.dataset.turnProcess) >= Number(best.dataset.turnProcess) ? el : best, null);
			const turn = Number(row?.getAttribute('data-turn-process') ?? -1);
			const running = Boolean(session?.getSnapshot()?.running || chat.querySelector(HOST_DOM.chatRunning));
			if (running) {
				clearTimeout(timer); clearTimeout(reset);
				pending = true; setPose('idle');
				return;
			}
			if (pending && turn > lastTurn) {
				pending = false; clearTimeout(reset);
				if (row?.querySelector(HOST_DOM.turnDurationNumber)) {
					setPose('happy');
					timer = setTimeout(() => setPose('idle'), 2200);
				} else setPose('idle');
			} else if (pending) {
				clearTimeout(reset);
				reset = setTimeout(() => { pending = false; setPose('idle'); }, 1250);
			}
			lastTurn = Math.max(lastTurn, turn);
		};
		const scheduler = createFrameScheduler(doc.defaultView, onChange);
		const observer = new MutationObserver(scheduler.schedule);
		onChange();
		return () => { scheduler.cancel(); observer.disconnect(); off?.(); clearTimeout(timer); clearTimeout(reset); };
	}, [ctx, dot, id]);
	return jsxs('h1', { ref: anchor, className: 'pp-assistant-identity', 'data-pp-compact': compact ? '' : undefined, 'data-avatar-state': pose, children: [
		jsx('span', { className: 'pp-assistant-face', 'aria-hidden': true,
			children: jsxs('picture',{children:[
				jsx('source',{media:'(prefers-reduced-motion: reduce)', srcSet:assistantPixelArt.still}),
				jsx('img',{src:assistantPixelArt[pose], alt:'', width:80,height:80},pose)
			]}) }),
		jsx('span', { className: 'pp-assistant-name', children: t('dotTitle') }),
	] });
}

function DotMemory({ dot, scopedSessionId, t }) {
	const dotId = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
	const [panel, setPanel] = useState('');
	const open = panel !== '';
	const [stats, setStats] = useState([]);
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
		else setPanel('');
	}
	usePopoverDismiss(open, container, trigger, dismiss);
	useEffect(() => {
		if (panel) container.current?.querySelector('.pp-mode-popover button')?.focus();
	}, [panel]);
	useEffect(() => {
		if (panel !== 'memory' || scopedSessionId !== dotId) return;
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
	}, [panel, dot, dotId, scopedSessionId]);
	useEffect(() => {
		if (panel !== 'stats' || scopedSessionId !== dotId || !container.current) return;
		const doc = container.current.ownerDocument;
		const selector = '[data-conversation-content][data-conversation-session]';
		const body = [...doc.querySelectorAll(selector)].find(node => node.dataset.conversationSession === scopedSessionId && node.getClientRects().length);
		const header = container.current.closest('header');
		const Observer = doc.defaultView?.MutationObserver;
		const scheduler = createFrameScheduler(doc.defaultView, read);
		const observer = Observer && new Observer(scheduler.schedule);
		let statsTarget, statsParent;
		function read() {
			// Use the host's localized stats summary, not inferred numbers or hidden popup text.
			const legacy = body?.querySelector(HOST_DOM.composerStats);
			const target = legacy ?? body?.querySelector(HOST_DOM.composerSeat) ?? body ?? null;
			const parent = target?.parentElement;
			if (observer && (target !== statsTarget || parent !== statsParent)) {
				statsTarget = target; statsParent = parent;
				observer.disconnect();
				if (target) observer.observe(target, { childList: true, characterData: true, subtree: true,
					attributes: true, attributeFilter: ['aria-label'] });
				// Detect replacement of a stats or composer container without observing message content.
				for (let node = parent; node && body.contains(node); node = node.parentElement)
					observer.observe(node, { childList: true });
				if (header) observer.observe(header, { attributes: true, attributeFilter: ['aria-label'], subtree: true });
			}
			const rows = [...(legacy?.children ?? body?.querySelectorAll(HOST_DOM.composerStat) ?? [])]
				.map(node => (node.querySelector('button[aria-label]')?.getAttribute('aria-label') || node.textContent).trim()).filter(Boolean);
			const context = header?.querySelector('[data-powerpack-hud="watermark"]')?.getAttribute('aria-label');
			if (context) rows.push(context);
			setStats(previous => JSON.stringify(previous) === JSON.stringify(rows) ? previous : rows);
		}
		read();
		return () => { scheduler.cancel(); observer?.disconnect(); };
	}, [panel, dotId, scopedSessionId]);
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
	const menuItem = (label, glyph, target) => jsxs('button', { type: 'button', className: 'pp-dot-option',
		onClick: () => setPanel(target), children: [icon(glyph), t(label)] });
	const paneHeader = (label) => jsxs('div', { className: 'pp-dot-options-heading', children: [
		jsx('button', { type: 'button', className: 'pp-dot-options-trigger', 'aria-label': t('dotOptionsBack'),
			onClick: () => { if (!saving) { stopEditing(); setPanel('menu'); } }, children: icon('arrowLeft') }),
		jsx('h4', { children: t(label) }),
	] });
	return jsxs('div', {
		className: 'pp-dot-memory',
		ref: container,
		children: [
			jsxs('button', {
				type: 'button',
				ref: trigger,
				className: 'pp-dot-options-trigger',
				'aria-label': t('dotOptions'),
				title: t('dotOptions'),
				'aria-expanded': open,
				onClick: () => (open ? dismiss() : setPanel('menu')),
				children: icon('sliders'),
			}),
			panel === 'menu' && jsxs('div', { className: 'pp-mode-popover pp-dot-options-list',
				children: [menuItem('dotMemory', 'spark', 'memory'), menuItem('dotStats', 'gauge', 'stats')] }),
			panel === 'stats' && jsxs('div', { className: 'pp-mode-popover pp-memory-pane',
				children: [paneHeader('dotStats'), stats.length ? jsx('ul', { className: 'pp-dot-stats-list',
					children: stats.map((row, i) => jsx('li', { children: row }, i)) }) : jsx('small', { children: t('dotStatsEmpty') })] }),
			panel === 'memory' &&
				jsxs('div', {
					className: 'pp-mode-popover pp-memory-pane',
					children: [
						paneHeader('dotMemory'),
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
	const attachmentToast = createHandoffAttachmentToast(ctx, t);
	const modes = createModeActions(ctx, attachmentToast.show);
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
	ctx.effect(attachmentToast.mount, 'powerpack: handoff attachment toast');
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
				() => jsx('span', { 'aria-hidden': true, className: 'pp-sidebar-assistant-mark',
					style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 16, height: 16 },
					children: assistantWhale(16) }),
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
					inject: (scopedSessionId) => ({ scopedSessionId, status, fillComposer, modes }),
				},
				SessionHud,
			),
		'powerpack: session HUD',
	);
	ctx.effect(
		() => register('conversation.session.header.utilities', {
			id: 'powerpack-assistant-identity', order: 898,
			inject: (scopedSessionId) => ({ ctx, dot, scopedSessionId }),
		}, AssistantIdentity),
		'powerpack: assistant identity',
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
