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
			rememberMode: ['Remember last mode', '记住上次选择'],
			sessionMode: ['New session mode', '新会话模式'],
			chatMode: ['💬 Chat', '💬 Chat'],
			workMode: ['🛠 Work', '🛠 工作'],
			workMenu: ['Choose work preset', '选择工作预设'],
			commonWork: ['Common work presets', '常用工作模式'],
			'pp-chat': ['Read-only chat', '轻量只读对话'],
			modeSelectFailed: ['Could not switch mode. Try selecting it again.', '无法切换模式，请重试。'],
			modePromptFailed: ['Could not send the suggested question.', '无法发送推荐问题。'],
			chatPromptRead: ['Help me understand this error file', '帮我读下这个报错文件'],
			chatPromptCompare: ['Compare two ways to organize this', '对比两种折叠方案'],
			chatPromptImages: ['Explain how image 413 recovery works', '解释图片 413 恢复机制'],
			workPromptRead: ['Review this workspace and report findings', '审查这个工作区并汇报发现'],
			workPromptPlan: ['Prepare a plan and acceptance criteria', '拟定实施计划和验收条件'],
			workPromptTest: ['Find the relevant checks and run them', '找出并运行相关测试'],
			dotTitle: ['✦ Dot Chief Assistant', '✦ Dot 首席助手'],
			dotReturn: ['✦ Continue planning with Dot →', '✦ 回到 Dot 首席助手继续规划 →'],
			dotOpening: ['Opening Dot…', '正在打开 Dot…'],
			dotRetry: ['Retry', '重试'],
			dotUnavailable: [
				'Dot needs an authenticated owner or local compatibility enabled on a loopback host.',
				'Dot 需要 owner 身份，或在回环宿主开启本机兼容。',
			],
			dotMemory: ['✦ Long-term memory', '✦ 长期记忆'],
			dotMemoryEmpty: ['No saved notes yet.', '暂无已保存的记忆。'],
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
			copyInstruction: ['Copy as instruction for main session', '复制为给主会话的指令'],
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
				'Allow legacy local SideChat (127.0.0.1 single-user only)',
				'允许旧版宿主本机 SideChat（仅限 127.0.0.1 单人环境）',
			],
			sideChatLegacyHelp: [
				'Only for local DSH 0.2.0-rc.2 without native owner auth; refused on non-loopback hosts. Not needed on 0.2.1-rc.5+.',
				'仅用于无原生 owner 鉴权的本机 DSH 0.2.0-rc.2；非回环监听将自动拒绝。0.2.1-rc.5+ 无需开启。',
			],
			sideChatLegacyBanner: [
				'SideChat is off by default because this DSH build provides no native owner auth. For local single-user use, enable the legacy option above.',
				'当前 DSH 未提供原生 owner 鉴权，SideChat 已按安全默认关闭。若仅在本机单人使用，可在上方开启旧版兼容项。',
			],
			sideChatNonLoopback: [
				'Legacy SideChat is refused because the web server is not bound to loopback.',
				'当前 Web 服务未仅绑定回环地址，已拒绝启用旧版 SideChat 兼容模式。',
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

		function statusStore(ctx) {
			const listeners = new Set();
			const watchers = new Set();
			let current = loading;
			let controller;
			let timer;
			let request;
			let refreshAgain = false;

			async function refresh(signal) {
				try {
					const rpc = ctx.get('connection')?.rpc;
					const result = await rpc?.call('/api', NAMESPACE + '/status', { args: {} }, signal);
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
			function subscribe(group, listener) {
				group.add(listener);
				if (group.size === 1 && (group === listeners || current.phase === 'loading')) void poll();
				return () => {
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
				if (accepted && ['features', 'defaultNewSessionMode'].includes(path[0])) onMutate?.();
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
					checkbox(['pinExploreSubagentReadonly'], config.pinExploreSubagentReadonly ?? true, 'pin', {
						help: 'pinHelp',
					}),
					numberField(['auditRingSize'], config.auditRingSize ?? 200, 'ring', 1, 1000, 1, 'ringHelp'),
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
					checkbox(['features', 'sideChat'], sideEnabled, 'config.sideChat', { help: 'sideChatHelp' }),
					checkbox(
						['features', 'allowLegacyLocalSideChat'],
						config.features?.allowLegacyLocalSideChat ?? false,
						'config.allowLegacyLocalSideChat',
						{
							help: mode === 'native-owner' ? 'sideChatNativeOwned' : 'sideChatLegacyHelp',
							tone: mode === 'legacy-local-opt-in' ? ui.warn : muted,
							inactive: !sideEnabled,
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
							return jsx(
								'li',
								{
									children: [
										Number.isFinite(time.getTime()) && time.toLocaleTimeString(),
										t(type),
										tool,
										Number.isInteger(offloaded) && t('imagesOffloaded') + ' ' + offloaded,
										Number.isInteger(kept) && t('imagesKept') + ' ' + kept,
										fromRoute &&
											toRoute &&
											fromRoute.provider + '/' + fromRoute.model + ' → ' + toRoute.provider + '/' + toRoute.model,
									]
										.filter(Boolean)
										.join(' · '),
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
				location: 'page',
			};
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
				publish({ open: false, id: null, busy: false, messages: [], tools: [], phase: 'idle' });
				await closeRemote(id);
			}
			async function reset(patch) {
				const id = state.id;
				stop();
				controller = new AbortController();
				publish({ id: null, busy: false, messages: [], tools: [], phase: 'ready', ...patch });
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
				await reset({ modelKey: key });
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
						messages: Array.isArray(value?.messages) ? value.messages : [],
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
				publish({ busy: true, phase: 'ready', messages: [...state.messages, { role: 'user', text: prompt }] });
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
				.pp-status[data-busy]::before { content: '●'; margin-inline-end: 5px; animation: pp-pulse 1.2s ease-in-out infinite; }
				@keyframes pp-pulse { 50% { opacity: .35; } }
				.pp-composer { border: ${border}; border-radius: var(--dsw-radius-xl, 20px); background: var(--dsw-specific-input-major, ${layer});
					box-shadow: var(--dsw-elevation-soft, none); padding: 8px; }
				.pp-composer:focus-within { border-color: var(--dsw-focus-ring-color, Highlight); }
				.pp-composer textarea { display: block; box-sizing: border-box; width: 100%; border: 0; color: inherit; background: transparent;
					resize: none; overflow-y: auto; padding: 2px 4px; font: inherit; line-height: 1.45; outline: none; }
				.pp-composer textarea:focus-visible { outline: none; }
				.pp-composer .pp-send { width: 32px; height: 32px; flex: none; border-radius: 50%; padding: 0; font-size: 17px; }
				.pp-drawer .pp-send:hover:not(:disabled), .pp-settings .pp-primary:hover { background: var(--dsw-alias-button-info-hover, ${primary}) !important; }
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
				.pp-switch { appearance: none; flex: none; margin: 0; width: 36px; height: 20px; padding: 2px; border: 0;
					border-radius: 100px; background: var(--dsw-alias-border-l3, #888); cursor: pointer; }
				.pp-switch::before { content: ''; display: block; width: 16px; height: 16px; background: #fff;
					border-radius: 50%; transition: transform .15s ease; }
				.pp-switch:checked { background: var(--dsw-alias-state-business-primary, ${primary}); }
				.pp-switch:checked::before { transform: translateX(16px); }
				.pp-switch:disabled { opacity: .5; cursor: default; }
				.pp-disclosure { margin-top: 10px; background: ${layer}; padding: 12px; border-radius: var(--dsw-radius-md, 12px); }
				.pp-disclosure[open] > summary { margin-bottom: 10px; }
				.pp-mode-dock { display: grid; justify-items: center; gap: 10px; margin: 8px 0; font: 13px/1.4 var(--dsw-font-family, system-ui); }
				.pp-suggestions { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6px; }
				.pp-pill, .pp-mode-segment > button { font: inherit; color: inherit; cursor: pointer; }
				.pp-pill { padding: 4px 10px; border-radius: 999px; border: ${border}; background: ${canvas}; }
				.pp-pill:hover, .pp-mode-segment > button:hover { background: ${layer}; }
				.pp-mode-segment { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px;
					padding: 3px; border: ${border}; background: ${canvas}; border-radius: 999px; }
				.pp-mode-segment > button { padding: 5px 10px; border: 0; border-radius: 999px; background: transparent; }
				.pp-mode-segment > button[aria-pressed="true"] { background: ${layer}; font-weight: 600; }
				.pp-mode-dock button:disabled { opacity: .5; cursor: default; }
				.pp-mode-popover { position: absolute; z-index: 992; inset: calc(100% + 5px) 0 auto auto;
					min-width: min(260px, 84vw); max-width: 88vw; padding: 9px; border: ${border};
					max-height: min(60vh, 420px); overflow: auto;
					background: ${canvas}; border-radius: var(--dsw-radius-md, 12px); box-shadow: var(--dsw-elevation-soft); }
				.pp-mode-popover details { margin-top: 5px; border-top: ${border}; padding-top: 6px; }
				.pp-mode-popover summary { cursor: pointer; padding: 4px; }
				.pp-mode-option { display: flex; gap: 8px; justify-content: space-between; text-align: start;
					width: 100%; padding: 6px; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
				.pp-mode-option:hover, .pp-mode-option[aria-pressed="true"] { background: ${layer}; border-radius: 7px; }
				.pp-dot-link { background: transparent; color: var(--dsw-alias-label-secondary); border: 0; cursor: pointer; font: inherit; }
				.pp-dot-memory { position: relative; }
				.pp-dot-memory .pp-mode-popover { max-height: 50vh; overflow: auto; min-width: min(340px, 84vw); }
				.pp-mode-dock :focus-visible, .pp-dot-memory :focus-visible { outline: 2px solid var(--dsw-focus-ring-color, Highlight); }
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
												jsx('span', {
													style:
														child.status === 'running' ? ui.success : child.status === 'idle' ? muted : ui.warn,
													children: '● ' + child.status,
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
		function mountSideChat(host, { sidechat, status: source, locale, t }, placement) {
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
			const star = element('span', 'pp-title-mark');
			star.textContent = '✦';
			star.setAttribute('aria-hidden', 'true');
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
			close.textContent = '×';
			controls.append(toggle, close);
			heading.append(identity, controls);

			const log = element('div', 'pp-log');
			log.setAttribute('role', 'log');
			log.setAttribute('aria-live', 'polite');
			const welcome = element('div', 'pp-welcome');
			const mark = element('span', 'pp-mark');
			mark.textContent = '✦';
			mark.setAttribute('aria-hidden', 'true');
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

			let copyState = '',
				copyTimer,
				copyGeneration = 0,
				lastText = '';
			const copy = button(
				'',
				async () => {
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
				},
				ui.btn,
			);
			actions.append(copy, copyError);
			function updateCopy() {
				const copied = copyState === 'copiedInstruction';
				copy.disabled = sidechat.getSnapshot().busy;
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
			send.textContent = '↑';
			send.type = 'submit';
			composerBar.append(modelSelect, keyboardHint, send);
			form.append(input, composerBar);
			form.addEventListener('submit', (event) => {
				event.preventDefault();
				if (send.disabled) return;
				const prompt = input.value;
				input.value = '';
				resizeInput();
				void sidechat.ask(prompt);
			});
			input.addEventListener('keydown', (event) => {
				if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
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
				send.disabled = state.busy || state.phase !== 'ready' || !state.target || !input.value.trim();
			}
			footer.append(strip, status, offline, form);
			drawer.append(heading, contextBar, gauge, tools, log, footer);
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
				launch.textContent = t('sideChatTitle');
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
				tools.textContent = counts.size ? '✦ ' + t('sideTools') + ' · ' + [...counts].join(', ') : '';
				input.placeholder = t('sidePlaceholder');
				input.setAttribute('aria-label', t('sidePlaceholder'));
				input.disabled = state.phase !== 'ready' || !state.target;
				keyboardHint.textContent = t('sideNewline');
				send.setAttribute('aria-label', t('send'));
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

		function usePopoverDismiss(open, container, trigger, setOpen) {
			useEffect(() => {
				if (!open || !container.current) return;
				const doc = container.current.ownerDocument;
				function dismissOutside(event) {
					if (!event.composedPath().includes(container.current)) setOpen(false);
				}
				function dismissWithEscape(event) {
					if (event.key !== 'Escape' || event.isComposing) return;
					event.preventDefault();
					setOpen(false);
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
			async function send(id, text) {
				const sessions = ctx.get('sessions');
				await sessions.using(id, { source: 'controllerOperation' }, async (reference) => {
					const { session } = await reference.ready;
					const echo = session.beginSubmission({ mode: 'queue', text, attachments: [] });
					try {
						const result = await session.prompt([{ type: 'text', text }], 'queue', undefined, echo.requestId);
						if (!result?.ok) throw new Error('Could not send prompt');
					} catch (error) {
						echo.abandon();
						throw error;
					}
				});
			}
			return { current, savedMode, select, remember, send };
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
				dispose() {
					style?.remove();
					listeners.clear();
				},
			};
		}

		function BlankModes({ sessionId, sessionOpen, modes, dot, status, t }) {
			const snapshot = useSyncExternalStore(status.watch, status.getSnapshot);
			const [preset, setPreset] = useState(() => modes.current(sessionId));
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
			async function choose(choice, remember = false, prompt) {
				if (active.current) return;
				active.current = true;
				setPending(true);
				setError('');
				try {
					if (choice !== modes.current(sessionId)) await modes.select(sessionId, choice);
					if (remember) modes.remember(choice);
					setPreset(choice);
					if (prompt) await modes.send(sessionId, prompt);
				} catch {
					setError(prompt ? 'modePromptFailed' : 'modeSelectFailed');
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
					setPreset(current);
					return;
				}
				const preferred = snapshot.value?.defaultNewSessionMode;
				void choose(preferred === 'remember' ? modes.savedMode() : preferred === 'work' ? 'pp-build' : 'pp-chat');
			}, [snapshot, preset, sessionOpen]);

			const work = Boolean(preset && preset !== 'pp-chat');
			const workPreset = work ? preset : 'pp-build';
			const suggestions = work
				? ['workPromptRead', 'workPromptPlan', 'workPromptTest']
				: ['chatPromptRead', 'chatPromptCompare', 'chatPromptImages'];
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
							children: [t(id), jsx('code', { children: id })],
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
									onClick: () => void choose(preset, false, t(key)),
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
							jsx('button', {
								type: 'button',
								disabled: pending,
								'aria-pressed': preset === 'pp-chat',
								onClick: () => {
									setMenu(false);
									void choose('pp-chat', true);
								},
								children: t('chatMode'),
							}),
							jsx('button', {
								type: 'button',
								disabled: pending,
								'aria-pressed': work,
								onClick: () => void choose(workPreset, true),
								children: t('workMode'),
							}),
							jsx('button', {
								type: 'button',
								ref: menuTrigger,
								disabled: pending,
								'aria-expanded': menu,
								'aria-label': t('workMenu'),
								onClick: () => setMenu(!menu),
								children: t(workPreset) + ' ▾',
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
					jsx('button', {
						type: 'button',
						className: 'pp-dot-link',
						onClick: () => void dot.open(sessionId).catch(() => setError('dotUnavailable')),
						children: t('dotReturn'),
					}),
					error && jsx('small', { role: 'alert', style: ui.error, children: t(error) }),
				],
			});
		}

		function ModeDock({ session, modes, dot, status, t }) {
			const dotId = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
			if (dotId === undefined || !session?.blank || session.sessionId === dotId) return null;
			const sessionOpen = session.openState === 'open' || session.openState === 'error';
			return jsx(
				BlankModes,
				{ sessionId: session.sessionId, sessionOpen, modes, dot, status, t },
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

		function DotMemory({ dot, scopedSessionId, t }) {
			const dotId = useSyncExternalStore(dot.subscribe, dot.getSnapshot);
			const [open, setOpen] = useState(false);
			const [content, setContent] = useState('');
			const container = useRef(null);
			const trigger = useRef(null);
			usePopoverDismiss(open, container, trigger, setOpen);
			useEffect(() => {
				if (!open) return;
				const controller = new AbortController();
				setContent(t('loading'));
				void dot.memory(controller.signal).then(
					(value) => {
						if (!controller.signal.aborted) setContent(value || t('dotMemoryEmpty'));
					},
					() => {
						if (!controller.signal.aborted) setContent(t('dotUnavailable'));
					},
				);
				return () => controller.abort();
			}, [open, dot, t]);
			if (!dotId || scopedSessionId !== dotId) return null;
			return jsxs('div', {
				className: 'pp-dot-memory',
				ref: container,
				children: [
					jsx('button', {
						type: 'button',
						ref: trigger,
						className: 'pp-pill',
						'aria-expanded': open,
						onClick: () => setOpen(!open),
						children: t('dotMemory'),
					}),
					open && jsx('div', { className: 'pp-mode-popover', style: ui.message, children: content }),
				],
			});
		}

		function apply(ctx) {
			const t = ctx.locale.bind(LOCALE);
			const status = statusStore(ctx);
			const sidechat = createSideChatStore(ctx);
			const modes = createModeActions(ctx);
			const dot = createDotNavigation(ctx);
			const drawerProps = { sidechat, status, locale: ctx.locale, t };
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
							inject: () => ({ modes, dot, status }),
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
						() => jsx('span', { children: '✦' }),
					),
				'powerpack: Dot entry',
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
			ctx.effect(() => () => sidechat.dispose(), 'powerpack: sidechat cleanup');
		}

		return {
			[Symbol.toStringTag]: 'Module',
			apply,
			name: NAMESPACE,
			inject: ['slots', 'locale', 'configForms', 'remote', 'remote.agentPresets', 'sessions', 'uiWorkspace'],
		};
	},
});
