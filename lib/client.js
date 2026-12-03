window.__ModuleLoader__.load({
	id: '@local/dsh-powerpack',
	factory(require) {
		const { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } = require('react');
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

		function fillMainComposer(ctx, text, { append = false, requireEmpty = false } = {}) {
			const cards = document.querySelectorAll('[data-composer-card]');
			for (const card of cards) {
				const input = card.querySelector('textarea') ?? card.querySelector('[contenteditable="true"]');
				if (!input?.getClientRects().length || input.disabled || input.readOnly || input.closest('[inert]'))
					continue;
				const view = input.ownerDocument.defaultView;
				const textarea = input instanceof view.HTMLTextAreaElement;
				const current = textarea ? input.value : input.innerText;
				const addition = append && current && !current.endsWith('\n') ? '\n' + text : text;
				if (requireEmpty && current.trim()) return false;
				const sessions = ctx.get('sessions');
				const active = Object.values(sessions?.list.getSnapshot().byId ?? {}).find(
					(row) => row.retainedBy?.mainView,
				);
				const binding = active && sessions.binding(active.id);
				const editor = binding && ctx.get('conversation')?.input?.for(binding.ctx);
				const state = editor?.state.getSnapshot();
				if (requireEmpty && (!state || state.phase !== 'plain' || state.draft.trim() || state.attachmentIds.length))
					return false;
				input.focus();
				if (textarea) {
					const value = append ? current + addition : addition;
					Object.getOwnPropertyDescriptor(view.HTMLTextAreaElement.prototype, 'value').set.call(input, value);
					input.dispatchEvent(new view.Event('input', { bubbles: true }));
					input.setSelectionRange(value.length, value.length);
					return true;
				}
				// Both supported hosts publish rich drafts through their scoped Conversation input facade.
				if (editor) {
					const { draft, draftRev, occurrences, phase } = state;
					if (phase === 'adjudicating' || phase === 'submitting') return false;
					const suffix = draft && !draft.endsWith('\n') ? '\n' + text : text;
					if (append && editor.actions?.insertText) {
						const end = occurrences.reduce((length, occurrence) => length - occurrence.length + 1, draft.length);
						if (!editor.actions.insertText(suffix, { start: end, end, draftRev })) return false;
					} else editor.setDraft(append ? draft + suffix : text);
					editor.focus();
					return true;
				}
				const selection = view.getSelection();
				if (!selection) return false;
				selection.selectAllChildren(input);
				if (append) selection.collapseToEnd();
				// The browser's edit transaction also updates the host's rich-text editor.
				return input.ownerDocument.execCommand('insertText', false, addition);
			}
			return false;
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
			const listeners = new Set();
			const locations = new Set();
			const preferenceKey = 'powerpack.sidechat.model';
			const available = (groups, key) =>
				groups.some((group) => group.models.some((model) => JSON.stringify([group.id, model.id]) === key));
			let preferred = '';
			try {
				preferred = globalThis.localStorage?.getItem(preferenceKey) ?? '';
			} catch {}
			function remember(key) {
				preferred = key;
				try {
					globalThis.localStorage?.setItem(preferenceKey, key);
				} catch {}
			}
			let state = {
				open: false,
				phase: 'idle',
				sessions: [],
				models: [],
				modelKey: preferred,
				target: '',
				id: null,
				messages: [],
				tools: [],
				busy: false,
				switchNotice: '',
				location: 'page',
			};
			let retainedMessages = [];
			let epoch = 0,
				timer,
				controller;
			const publish = (patch) => {
				state = { ...state, ...patch };
				for (const notify of listeners) notify();
			};
			async function call(method, request, signal) {
				const rpc = ctx.get('connection')?.rpc;
				if (typeof rpc?.call !== 'function') throw new Error('offline');
				const result = await rpc.call(
					'/api',
					NAMESPACE + '/' + method,
					{ args: request === undefined ? {} : { request } },
					signal,
				);
				if (!result?.ok) throw new Error('offline');
				return result.value;
			}
			function stop() {
				epoch++;
				clearTimeout(timer);
				timer = undefined;
				controller?.abort();
				controller = undefined;
			}
			async function refresh(loadModels = false) {
				if (!state.open || state.busy) return;
				const generation = epoch,
					signal = controller?.signal;
				try {
					const [rows, catalog] = await Promise.all([
						call('sidechatSessions', undefined, signal),
						loadModels ? call('sidechatModels', undefined, signal).catch(() => null) : null,
					]);
					if (generation !== epoch || !state.open) return;
					const sessions = Array.isArray(rows) ? rows : [];
					const current = sessions.find((row) => row.id === state.target);
					const target = current?.id ?? sessions[0]?.id ?? '';
					const previous = state.sessions.find((row) => row.id === state.target)?.route;
					const route = current?.route;
					const routeChanged =
						previous && route && (previous.provider !== route.provider || previous.model !== route.model);
					const patch = { sessions, target, phase: 'ready' };
					if (loadModels) {
						const groups = Array.isArray(catalog?.groups) ? catalog.groups : [];
						patch.models = groups.filter((group) => Array.isArray(group?.models));
						patch.modelKey = available(patch.models, preferred) ? preferred : '';
						if (catalog && preferred && !patch.modelKey) remember('');
					}
					if (
						state.id &&
						(target !== state.target ||
							(!state.modelKey && routeChanged) ||
							(patch.modelKey !== undefined && patch.modelKey !== state.modelKey))
					) {
						await reset(patch);
					} else publish(patch);
				} catch {
					if (generation === epoch && state.open) publish({ phase: 'offline' });
				}
			}
			async function open() {
				if (state.open) return;
				stop();
				controller = new AbortController();
				publish({ open: true, phase: 'loading' });
				await refresh(true);
			}
			async function closeRemote(id) {
				if (!id) return;
				try {
					await call('sidechatClose', { sideSessionId: id });
				} catch {
					// The host expires idle side sessions.
				}
			}
			async function close() {
				const id = state.id;
				stop();
				retainedMessages = [];
				publish({ open: false, id: null, busy: false, messages: [], tools: [], phase: 'idle', switchNotice: '' });
				await closeRemote(id);
			}
			async function stopTurn() {
				if (!state.busy) return;
				const { id, messages } = state;
				stop();
				retainedMessages = messages.slice(-50);
				const last = retainedMessages.at(-1);
				if (last?.role === 'assistant' && last.text)
					retainedMessages[retainedMessages.length - 1] = { ...last, stopped: true };
				publish({ id: null, busy: false, phase: 'ready', messages: retainedMessages });
				await closeRemote(id);
			}
			async function reset(patch) {
				const id = state.id;
				stop();
				controller = new AbortController();
				retainedMessages = [];
				publish({ id: null, busy: false, messages: [], tools: [], phase: 'ready', switchNotice: '', ...patch });
				await closeRemote(id);
			}
			async function select(target) {
				if (!state.open || state.busy || target === state.target) return;
				await reset({ target });
			}
			async function selectModel(key) {
				if (
					!state.open ||
					state.busy ||
					state.phase !== 'ready' ||
					key === state.modelKey ||
					(key && !available(state.models, key))
				)
					return;
				remember(key);
				const name =
					key &&
					state.models
						.flatMap(({ id, models }) => models.filter((model) => JSON.stringify([id, model.id]) === key))
						.at(0)?.name;
				await reset({
					modelKey: key,
					switchNotice: name || state.sessions.find(({ id }) => id === state.target)?.route?.model || true,
				});
			}
			async function poll(id, generation) {
				if (generation !== epoch || !state.open) return;
				try {
					const value = await call('sidechatPoll', { sideSessionId: id }, controller?.signal);
					if (generation !== epoch || !state.open || id !== state.id) return;
					publish({
						...(value?.context || typeof value?.hasRecentError === 'boolean'
							? {
									sessions: state.sessions.map((row) =>
										row.id === state.target
											? {
													...row,
													context: value.context ?? row.context,
													hasRecentError: value.hasRecentError ?? row.hasRecentError,
												}
											: row,
									),
								}
							: {}),
						messages: [...retainedMessages, ...(Array.isArray(value?.messages) ? value.messages : [])],
						tools: Array.isArray(value?.tools) ? value.tools : [],
						busy: Boolean(value?.running),
						phase: 'ready',
					});
					if (value?.running) timer = setTimeout(() => void poll(id, generation), 500);
					else void refresh();
				} catch {
					if (generation === epoch) publish({ busy: false, phase: 'offline' });
				}
			}
			async function ask(prompt) {
				if (
					!state.open ||
					state.phase !== 'ready' ||
					!state.target ||
					state.busy ||
					typeof prompt !== 'string' ||
					!prompt.trim()
				)
					return;
				stop();
				controller = new AbortController();
				const generation = epoch,
					target = state.target,
					sideSessionId = state.id,
					[provider, model] = state.modelKey ? JSON.parse(state.modelKey) : [];
				publish({
					busy: true,
					phase: 'ready',
					switchNotice: '',
					messages: [...state.messages, { role: 'user', text: prompt }],
				});
				try {
					const value = await call('sidechatAsk', {
						targetSessionId: target,
						...(sideSessionId ? { sideSessionId } : {}),
						prompt,
						...(provider && { modelSelection: { provider, model } }),
					});
					const id = value?.sideSessionId;
					if (!id) throw new Error('offline');
					if (generation !== epoch || !state.open) return closeRemote(id);
					publish({ id });
					await poll(id, generation);
				} catch {
					if (generation === epoch) publish({ busy: false, phase: 'offline' });
				}
			}
			function updateLocation() {
				const location = ['header', 'dom'].find((place) => locations.has(place)) ?? 'page';
				publish({ location });
			}
			function claim(location) {
				locations.add(location);
				updateLocation();
				return () => {
					locations.delete(location);
					updateLocation();
				};
			}
			return {
				subscribe: (notify) => {
					listeners.add(notify);
					return () => listeners.delete(notify);
				},
				getSnapshot: () => state,
				open,
				close,
				select,
				selectModel,
				stopTurn,
				clearSwitchNotice: () => publish({ switchNotice: '' }),
				ask,
				refresh,
				claim,
				dispose: () => {
					void close();
					listeners.clear();
				},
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
			width: 'min(440px, 100vw)',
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
		function mountSideChat(host, { sidechat, status: source, locale, t, fillComposer }, placement) {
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
			const launch = button('pp-launch', () => void sidechat.open(), {
				...ui.chip,
				...(placement === 'dom' && {
					position: 'fixed',
					right: 20,
					bottom: 20,
					zIndex: 989,
					pointerEvents: 'auto',
				}),
			});
			const drawer = element('aside', 'pp-drawer', drawerStyle);
			drawer.setAttribute('role', 'dialog');
			drawer.tabIndex = -1;
			drawer.hidden = launch.hidden = true;
			host.append(launch, drawer);

			const heading = element('header', 'pp-header');
			const identity = element('div');
			const controls = element('div');
			const title = element('strong');
			const star = icon('panel', doc);
			star.classList.add('pp-title-mark');
			const badge = element('span', 'pp-readonly', { ...ui.badge, ...ui.success });
			const compatBadge = element('span', 'pp-compat', { ...ui.badge, ...ui.warn });
			identity.append(star, title, badge, compatBadge);
			const contextBar = element('label', 'pp-context-bar');
			const contextLabel = element('small', '', muted);
			const selector = element('select', 'pp-ghost-select');
			selector.addEventListener('change', () => void sidechat.select(selector.value));
			contextBar.append(contextLabel, selector);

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
					if (fillComposer(lastText, { append: true })) void sidechat.close();
					else void copyText();
				},
				ui.btnPrimary,
			);
			actions.append(insert, copy, copyError);
			function updateCopy() {
				const copied = copyState === 'copiedInstruction';
				copy.disabled = sidechat.getSnapshot().busy;
				insert.disabled = copy.disabled;
				insert.textContent = t('insertComposer');
				copy.textContent = t(copied ? copyState : 'copyInstruction');
				copy.style.color = copied ? ui.success.color : '';
				copyError.textContent = copyState === 'copyFailed' ? t('copyFailed') : '';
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
				if (!sidechat.getSnapshot().busy) return;
				event.preventDefault();
				void sidechat.stopTurn();
			});
			composerBar.append(modelSelect, keyboardHint, send);
			form.append(input, composerBar);
			form.addEventListener('submit', (event) => {
				event.preventDefault();
				if (send.disabled || sidechat.getSnapshot().busy || !input.value.trim()) return;
				const prompt = input.value;
				input.value = '';
				resizeInput();
				void sidechat.ask(prompt);
			});
			input.addEventListener('keydown', (event) => {
				if (
					event.key !== 'Enter' ||
					event.shiftKey ||
					event.isComposing ||
					event.keyCode === 229 ||
					sidechat.getSnapshot().busy
				)
					return;
				event.preventDefault();
				form.requestSubmit();
			});
			input.addEventListener('input', resizeInput);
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
				send.disabled = !state.busy && (state.phase !== 'ready' || !state.target || !input.value.trim());
			}
			footer.append(strip, status, offline, form);
			drawer.append(heading, contextBar, gauge, tools, banner, log, footer);
			drawer.addEventListener('keydown', (event) => {
				if (event.key === 'Escape' && !event.isComposing && event.keyCode !== 229) {
					event.preventDefault();
					event.stopPropagation();
					void sidechat.close();
				}
			});

			let previousMessages, previousSessions, previousModels, previousPhase, previousTarget, opener, statusOff;
			function render() {
				const state = sidechat.getSnapshot();
				const value = source.getSnapshot().value;
				const active = state.location === placement;
				const open = active && state.open;
				if (open && !statusOff) {
					statusOff = noSubscription();
					statusOff = source.subscribe(render);
				} else if (!open && statusOff) {
					statusOff();
					statusOff = undefined;
				}
				launch.replaceChildren(icon('panel', doc), t('sideChatTitle'));
				launch.title = t('sideChatTitle') + ' · Alt+/';
				launch.hidden = !active || open || placement === 'page' || value?.capabilities?.sideChat !== true;
				const focus = open && drawer.hidden;
				const restore = !open && !state.open && drawer.contains(doc.activeElement);
				const closing = !open && !drawer.hidden;
				drawer.hidden = !open;
				if (!open) {
					if (closing) {
						if (restore) (opener?.isConnected && opener !== doc.body ? opener : launch).focus();
						input.value = '';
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
				contextLabel.textContent = t('mainSession');
				selector.setAttribute('aria-label', t('mainSession'));
				selector.disabled = state.busy || state.phase !== 'ready' || !state.sessions.length;
				if (previousSessions !== state.sessions) {
					previousSessions = state.sessions;
					selector.replaceChildren(
						...state.sessions.map((row) => {
							const option = makeElement(doc, 'option', sessionLabel(row));
							option.value = row.id;
							return option;
						}),
					);
				}
				selector.value = state.target;
				const main = state.sessions.find((row) => row.id === state.target);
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
				modelSelect.disabled = state.busy || state.phase !== 'ready' || !state.target;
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
					chip.disabled = state.busy || state.phase !== 'ready' || !state.target;
				});
				refresh.textContent = t('refresh');
				refresh.disabled = state.busy || state.phase === 'loading';
				status.toggleAttribute('data-busy', state.busy);
				status.textContent = state.busy
					? t('answering')
					: state.phase === 'loading'
						? t('loading')
						: state.phase === 'ready' && !state.target
							? t('noMainSession')
							: '';
				const failed = state.phase === 'offline';
				if (failed) offline.replaceChildren(t('sideUnavailable') + ' ', refresh);
				else offline.textContent = '';

				if (previousTarget !== state.target) {
					input.value = '';
					resetCopy();
				}
				previousTarget = state.target;
				const latest = state.messages.findLast((message) => message.role === 'assistant' && message.text);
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
							...state.messages.map((message) => {
								const { role, text } = message;
								if (role === 'user') {
									const user = element('div', 'pp-user');
									user.textContent = text;
									return user;
								}
								const bubble = element('div', 'pp-advisor', role === 'error' ? ui.bubbleError : undefined);
								const content = element('div', 'pp-md');
								content.append(renderMarkdown(doc, text));
								bubble.append(content);
								if (message.stopped) bubble.append(makeElement(doc, 'small', t('stopped'), muted));
								if (message === latest) bubble.append(actions);
								return bubble;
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
				input.disabled = state.phase !== 'ready' || !state.target;
				keyboardHint.textContent = t('sideNewline');
				send.setAttribute('aria-label', t(state.busy ? 'stop' : 'send'));
				send.type = state.busy ? 'button' : 'submit';
				send.toggleAttribute('data-stopping', state.busy);
				const glyph = state.busy ? stopIcon : sendIcon;
				if (send.firstChild !== glyph) send.replaceChildren(glyph);
				resizeInput();
				if (focus) drawer.focus();
			}
			toggle.addEventListener('click', render);
			const off = sidechat.subscribe(render);
			const offStatus = placement !== 'page' ? source.watch(render) : undefined;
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
				const state = sidechat.getSnapshot();
				if (state.open && state.location === placement) void sidechat.close();
				launch.remove();
				drawer.remove();
			};
		}

		function SideChatDrawer({ drawerProps, placement }) {
			const ref = useRef(null);
			useEffect(() => {
				const release = placement === 'header' ? drawerProps.sidechat.claim('header') : undefined;
				const unmount = mountSideChat(ref.current, drawerProps, placement);
				return () => {
					release?.();
					unmount();
				};
			}, [drawerProps, placement]);
			return jsx('div', { ref });
		}

		function mountGlobalSideChatFallback(drawerProps) {
			if (typeof document === 'undefined') return;
			if (!document.body) {
				let cleanup;
				const ready = () => {
					cleanup = mountGlobalSideChatFallback(drawerProps);
				};
				document.addEventListener('DOMContentLoaded', ready, { once: true });
				return () => {
					document.removeEventListener('DOMContentLoaded', ready);
					cleanup?.();
				};
			}
			const host = document.createElement('div');
			host.dataset.powerpackSidechat = 'fallback';
			document.body.append(host);
			const release = drawerProps.sidechat.claim('dom');
			const unmount = mountSideChat(host, drawerProps, 'dom');
			return () => {
				unmount();
				release();
				host.remove();
			};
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
			const launcher =
				drawerProps &&
				value?.capabilities?.sideChat === true &&
				jsx('button', {
					type: 'button',
					className: 'pp-primary',
					style: ui.btnPrimary,
					onClick: () => {
						if (surface !== 'item' && drawerProps.sidechat.getSnapshot().location === 'page') return;
						close?.();
						void drawerProps.sidechat.open();
					},
					children: t('sideChatTitle'),
				});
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
					surface === 'item' && drawerProps && jsx(SideChatDrawer, { drawerProps, placement: 'page' }),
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
					})().finally(() => {
						opening = undefined;
					});
					return opening;
				},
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
			const fillComposer = (text, options) => fillMainComposer(ctx, text, options);
			const drawerProps = { sidechat, status, locale: ctx.locale, t, fillComposer };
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
							inject: () => ({ drawerProps }),
						},
						(props) => jsx(SideChatDrawer, { ...props, placement: 'header' }),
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
			ctx.effect(() => mountGlobalSideChatFallback(drawerProps), 'powerpack: global SideChat fallback');
			ctx.effect(() => {
				if (typeof document === 'undefined') return;
				function onShortcut(event) {
					if (
						event.isComposing ||
						event.repeat ||
						!event.altKey ||
						event.ctrlKey ||
						event.metaKey ||
						(event.key !== '/' && event.code !== 'Slash') ||
						status.getSnapshot().value?.capabilities?.sideChat !== true
					)
						return;
					event.preventDefault();
					void (sidechat.getSnapshot().open ? sidechat.close() : sidechat.open());
				}
				document.addEventListener('keydown', onShortcut);
				return () => document.removeEventListener('keydown', onShortcut);
			}, 'powerpack: SideChat shortcut');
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
