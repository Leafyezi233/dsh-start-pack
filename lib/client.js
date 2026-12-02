window.__ModuleLoader__.load({
	id: '@local/dsh-powerpack',
	factory(require) {
		const { useState, useSyncExternalStore } = require('react');
		const { jsx, jsxs } = require('react/jsx-runtime');
		const NAMESPACE = 'powerpack';
		const LOCALE = 'plugins.powerpack';
		const en = {
			sideChatTitle: 'SideChat',
			readonlyBadge: 'Read-only',
			close: 'Close',
			mainSession: 'Main session',
			contextUnknown: 'Native context telemetry unavailable',
			contextBudget: 'Context budget',
			compressHint: 'Checkpoint threshold reached; use billion-context compress.',
			contextWarn: 'Context approaching 200K.',
			swarmBoard: 'Swarm board',
			emptySwarm: 'No swarm tasks',
			verified: 'Verified',
			chipProgress: 'Current progress',
			chipSwarm: 'Swarm status',
			chipError: 'Analyze recent errors',
			chipRisk: 'Assess change risks',
			refresh: 'Refresh',
			sideUnavailable: 'SideChat unavailable or not authorized.',
			noMainSession: 'No active main session.',
			you: 'You',
			assistant: 'Advisor',
			copyInstruction: 'Copy as instruction for main session',
			copyFailed: 'Clipboard unavailable',
			sidePlaceholder: 'Ask about the main session',
			answering: 'Answering…',
			send: 'Send',
			protected_path: 'Protected path',
			destructive_cmd: 'Destructive command',
			scope_conflict: 'Scope conflict',
			audit_gate: 'Verification gate',
			prompt_drift: 'Prompt drift',
			filterAll: 'All audit categories',
			'config.compaction': 'Context compression',
			'config.features': 'Features',
			'config.guardrails': 'Guardrails',
			'config.swarm': 'Swarm quotas',
			'config.fallbackToNative': 'Allow native fallback',
			'config.autoCheckpointOnCompact': 'Checkpoint at trigger',
			'config.memory': 'Project memory',
			'config.projectInstructions': 'Project instructions',
			'config.crossSession': 'Cross-session recall',
			'config.sideChat': 'SideChat',
			'config.webTools': 'Web tools',
			'config.planning': 'Plan mode',
			'config.todo': 'Todo tools',
			'config.slashCommands': 'Slash commands',
			'config.promptDriftMonitor': 'Prompt hash monitoring',
			'config.protectSensitivePaths': 'Protect sensitive paths',
			'config.blockDestructiveShell': 'Block destructive shell in batch',
			'config.enabled': 'Enable swarms',
			'config.enforceWriteScopes': 'Require scoped writes',
			'config.contextBudgetTokens': 'Token budget',
			'config.warnRatio': 'Warning ratio',
			'config.triggerRatio': 'Trigger ratio',
			'config.maxScoutConcurrency': 'Scout concurrency ceiling',
			'config.maxCoderConcurrency': 'Coder concurrency ceiling',
			'config.maxVerifierConcurrency': 'Verifier concurrency ceiling',
			'config.maxDelegationDepth': 'Delegation depth',
			'config.selfAuditMode': 'Self-audit mode',
			'config.off': 'Off',
			'config.warn': 'Warn',
			'config.strict': 'Strict',
			'config.checkpointDirectory': 'Checkpoint directory (blank = default)',
			'config.hotHelp':
				'Existing tools are masked at request boundaries. Enabling a plugin not mounted in this session requires a new session or native recompose.',
			swarm_persistence: 'Swarm persistence',
			missingBili: 'Unavailable billion-context tools',
			subagents: 'Active subagents',
			blockedAudit: 'Verification blocked',
			journalMode: 'Board persistence',
			title: 'DSH Powerpack',
			loading: 'Connecting to Powerpack…',
			offline: 'Powerpack status is temporarily unavailable.',
			active: 'billion-context compression',
			native: 'Native compression',
			'billion-required': 'Install or activate billion-context; native fallback is off',
			advanced: 'Powerpack v1 settings',
			unsupported: 'Native filesystem-observation switching remains unavailable in this host adapter.',
			pending: 'Waiting for compression arbitration',
			unknown: 'Compression status unknown',
			skills: 'Bundled skills',
			pinned: 'Legacy explore pin enabled',
			unpinned: 'Legacy explore pin disabled',
			pin: 'Pin legacy explore subagents to read-only',
			pinHelp: 'Subagents using pp-review always run in a read-only sandbox.',
			ring: 'Retained audit events',
			settingsUnavailable: 'Powerpack settings are unavailable.',
			readOnly: 'Settings are read-only in this deployment.',
			saveFailed: 'Could not save the setting. Please retry.',
			permission: 'Recommended permissions',
			'pp-build': 'Day-to-day coding',
			'pp-review': 'Read-only review and research',
			'pp-batch': 'Unattended work',
			'pp-delegate': 'Explore and delegate',
			'pp-brief': 'Minimal tools and stable context',
			'pp-architect': 'Read-only architecture',
			'pp-self-audit': 'Verified coding',
			'pp-swarm-scout': 'Scout swarm',
			'pp-swarm-lite': 'Light swarm',
			'pp-swarm-full': 'Engineering swarm',
			'pp-swarm-auto': 'Unattended swarm',
			audit: 'Permission and sandbox audit',
			policyAudit: 'Powerpack policy audit',
			denied: 'Denied',
			unavailable: 'Approval unavailable',
			cancelled: 'Cancelled',
			sandbox_corrupted: 'Sandbox runner failure',
			fs_guard: 'File observation guard',
			diagnose: 'Run the diagnose-windows-sandbox-acl skill in a conversation to check the Windows runner.',
			empty: 'No audit events recorded.',
			tools:
				'See dsh-context for context usage, /acp-cache for cache statistics, and dsh-ui-usage-billing for costs.',
		};
		const zh = {
			sideChatTitle: '伴生聊天',
			readonlyBadge: '只读',
			close: '关闭',
			mainSession: '主会话',
			contextUnknown: '原生上下文遥测不可用',
			contextBudget: '上下文水位',
			compressHint: '已达到检查点阈值；请使用 billion-context compress。',
			contextWarn: '上下文接近 200K。',
			swarmBoard: '蜂群任务板',
			emptySwarm: '暂无蜂群任务',
			verified: '已验证',
			chipProgress: '当前进度',
			chipSwarm: '蜂群状态',
			chipError: '最近报错分析',
			chipRisk: '改动风险评估',
			refresh: '刷新',
			sideUnavailable: '伴生聊天不可用或未获授权。',
			noMainSession: '没有活跃的主会话。',
			you: '你',
			assistant: '顾问',
			copyInstruction: '复制为给主会话的指令',
			copyFailed: '剪贴板不可用',
			sidePlaceholder: '询问主会话现状',
			answering: '回答中…',
			send: '发送',
			protected_path: '敏感路径',
			destructive_cmd: '高危命令',
			scope_conflict: '写范围冲突',
			audit_gate: '自审核门禁',
			prompt_drift: '提示词漂移',
			filterAll: '全部审计类型',
			'config.compaction': '上下文压缩',
			'config.features': '功能开关',
			'config.guardrails': '护栏',
			'config.swarm': '蜂群配额',
			'config.fallbackToNative': '允许原生兜底',
			'config.autoCheckpointOnCompact': '水位触发检查点',
			'config.memory': '项目记忆',
			'config.projectInstructions': '项目指令',
			'config.crossSession': '跨会话续接',
			'config.sideChat': '伴生聊天',
			'config.webTools': '联网工具',
			'config.planning': '计划模式',
			'config.todo': '待办工具',
			'config.slashCommands': '斜杠命令',
			'config.promptDriftMonitor': '提示词哈希监测',
			'config.protectSensitivePaths': '敏感路径保护',
			'config.blockDestructiveShell': '批处理高危命令拦截',
			'config.enabled': '启用蜂群',
			'config.enforceWriteScopes': '要求写范围租约',
			'config.contextBudgetTokens': 'Token 预算',
			'config.warnRatio': '预警比例',
			'config.triggerRatio': '触发比例',
			'config.maxScoutConcurrency': '侦察并发上限',
			'config.maxCoderConcurrency': '编码并发上限',
			'config.maxVerifierConcurrency': '核验并发上限',
			'config.maxDelegationDepth': '委派深度',
			'config.selfAuditMode': '自审核档位',
			'config.off': '关闭',
			'config.warn': '提醒',
			'config.strict': '严格',
			'config.checkpointDirectory': '检查点目录（空值为默认）',
			'config.hotHelp': '已装配工具在请求边界动态裁剪；启用当前会话未挂载的插件需要新会话或原生重新装配。',
			swarm_persistence: '蜂群持久化',
			missingBili: '缺失的 billion-context 工具',
			subagents: '活跃子代理',
			blockedAudit: '验证阻塞',
			journalMode: '任务板持久化',
			title: 'DSH Powerpack',
			loading: '正在连接 Powerpack…',
			offline: '暂时无法获取 Powerpack 状态。',
			active: 'billion-context 压缩',
			native: '原生压缩',
			'billion-required': '请安装或启用 billion-context；原生兜底已关闭',
			advanced: 'Powerpack v1 设置',
			unsupported: '当前宿主适配器尚不支持切换原生文件观察门禁。',
			pending: '正在等待压缩仲裁',
			unknown: '压缩状态未知',
			skills: '内嵌技能',
			pinned: '旧版探索只读限制已开启',
			unpinned: '旧版探索只读限制已关闭',
			pin: '为旧版探索子代理启用只读限制',
			pinHelp: '使用 pp-review 的子代理始终在只读沙箱中运行。',
			ring: '保留的审计事件数',
			settingsUnavailable: '当前无法读取 Powerpack 设置。',
			readOnly: '当前部署的设置为只读。',
			saveFailed: '设置保存失败，请重试。',
			permission: '权限搭配建议',
			'pp-build': '日常编码',
			'pp-review': '只读审查与调研',
			'pp-batch': '无人值守任务',
			'pp-delegate': '并行探索与委派',
			'pp-brief': '精简工具与稳定上下文',
			'pp-architect': '只读架构',
			'pp-self-audit': '自审核编码',
			'pp-swarm-scout': '侦察蜂群',
			'pp-swarm-lite': '轻量蜂群',
			'pp-swarm-full': '工程蜂群',
			'pp-swarm-auto': '无人值守蜂群',
			audit: '权限与沙箱审计',
			policyAudit: 'Powerpack 策略审计',
			denied: '已拒绝',
			unavailable: '审批不可用',
			cancelled: '已取消',
			sandbox_corrupted: '沙箱运行器故障',
			fs_guard: '文件观察门禁',
			diagnose: '请在对话中运行 diagnose-windows-sandbox-acl 技能，检查 Windows 沙箱运行器。',
			empty: '暂无审计事件。',
			tools: '上下文用量见 dsh-context，缓存统计见 /acp-cache，费用见 dsh-ui-usage-billing。',
		};
		const auditTypes = ['denied', 'unavailable', 'cancelled', 'sandbox_corrupted', 'fs_guard'];
		const recommendations = [
			['pp-build', 'workspace-write'],
			['pp-review', 'read-only / readonly-batch'],
			['pp-batch', 'workspace-batch'],
			['pp-delegate', 'workspace-write'],
			['pp-brief', 'workspace-write'],
			['pp-architect', 'read-only'],
			['pp-self-audit', 'workspace-write'],
			['pp-swarm-scout', 'readonly-batch'],
			['pp-swarm-lite', 'workspace-write'],
			['pp-swarm-full', 'workspace-write'],
			['pp-swarm-auto', 'workspace-batch'],
		];
		const loading = { phase: 'loading' };
		const muted = { color: 'var(--dsw-alias-label-secondary)' };

		// Summary and detail share one read-only poll while either view is mounted.
		function statusStore(ctx) {
			const listeners = new Set();
			let current = loading;
			let controller;
			let timer;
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
				timer = setTimeout(() => refresh(signal), 3000);
				for (const listener of listeners) listener();
			}
			return {
				getSnapshot: () => current,
				subscribe(listener) {
					listeners.add(listener);
					if (listeners.size === 1) {
						controller = new AbortController();
						void refresh(controller.signal);
					}
					return () => {
						listeners.delete(listener);
						if (listeners.size === 0) {
							controller.abort();
							clearTimeout(timer);
							current = loading;
						}
					};
				},
			};
		}

		function Health({ snapshot, t }) {
			if (snapshot.phase !== 'ready') return jsx('span', { style: muted, children: t(snapshot.phase) });
			const { compaction, skillCount, pinExploreSubagentReadonly } = snapshot.value;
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
				]
					.filter(Boolean)
					.join(' · '),
			});
		}

		function Settings({ form, t }) {
			const [saveState, setSaveState] = useState('');
			const state = form?.state;
			const config = state?.value ?? {};
			const writable = state?.status === 'ready' && state.writable && typeof form?.mutate === 'function';
			const disabled = !writable || saveState === 'saving';
			const ring = config.auditRingSize ?? 200;
			const groups = {
				compaction: { fallbackToNative: false, autoCheckpointOnCompact: true },
				features: {
					memory: true,
					projectInstructions: true,
					crossSession: true,
					sideChat: true,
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
			async function save(field, value) {
				if (disabled) return;
				setSaveState('saving');
				try {
					const accepted = await form.mutate([{ op: 'set', path: Array.isArray(field) ? field : [field], value }]);
					setSaveState(accepted ? '' : 'saveFailed');
				} catch {
					setSaveState('saveFailed');
				}
			}
			return jsxs('div', {
				style: { display: 'grid', gap: 8 },
				children: [
					state?.status !== 'ready' && jsx('p', { style: muted, children: t('settingsUnavailable') }),
					state?.status === 'ready' && !writable && jsx('p', { style: muted, children: t('readOnly') }),
					saveState === 'saveFailed' && jsx('p', { role: 'alert', children: t('saveFailed') }),
					jsxs('label', {
						children: [
							jsx('input', {
								type: 'checkbox',
								checked: config.pinExploreSubagentReadonly ?? true,
								'aria-describedby': 'powerpack-pin-help',
								disabled,
								onChange: ({ currentTarget }) => save('pinExploreSubagentReadonly', currentTarget.checked),
							}),
							' ',
							t('pin'),
						],
					}),
					jsx('small', { id: 'powerpack-pin-help', style: muted, children: t('pinHelp') }),
					jsxs('label', {
						children: [
							t('ring'),
							' ',
							jsx(
								'input',
								{
									type: 'number',
									min: 1,
									max: 1000,
									step: 1,
									defaultValue: ring,
									disabled,
									style: { width: '6em' },
									onBlur: async ({ currentTarget: input }) => {
										const next = input.valueAsNumber;
										if (!input.validity.valid || !Number.isInteger(next)) input.value = String(ring);
										else if (next !== ring) await save('auditRingSize', next);
									},
									onKeyDown: ({ key, currentTarget }) => {
										if (key === 'Enter') currentTarget.blur();
									},
								},
								ring + ':' + saveState,
							),
						],
					}),
					jsx('h4', { children: t('advanced') }),
					...Object.entries(groups).map(([group, fields]) =>
						jsxs(
							'fieldset',
							{
								children: [
									jsx('legend', { children: t('config.' + group) }),
									...Object.entries(fields).map(([key, fallback]) =>
										jsxs(
											'label',
											{
												style: { display: 'block' },
												children: [
													jsx('input', {
														type: 'checkbox',
														checked: config[group]?.[key] ?? fallback,
														disabled,
														onChange: ({ currentTarget }) => save([group, key], currentTarget.checked),
													}),
													' ',
													t('config.' + key),
												],
											},
											key,
										),
									),
									...(numericFields[group] ?? []).map(([key, fallback, min, max, step]) =>
										jsxs(
											'label',
											{
												style: {
													display: 'flex',
													gap: 8,
													alignItems: 'center',
													justifyContent: 'space-between',
												},
												children: [
													t('config.' + key),
													jsx(
														'input',
														{
															type: 'number',
															min,
															max,
															step,
															defaultValue: config[group]?.[key] ?? fallback,
															disabled,
															style: { width: '8em' },
															onBlur: async ({ currentTarget: input }) => {
																const old = config[group]?.[key] ?? fallback,
																	next = input.valueAsNumber;
																const warn = key === 'warnRatio' ? next : (config.compaction?.warnRatio ?? 0.75),
																	trigger =
																		key === 'triggerRatio' ? next : (config.compaction?.triggerRatio ?? 0.82);
																if (!input.validity.valid || !Number.isFinite(next) || warn > trigger) {
																	input.value = String(old);
																	return;
																}
																if (next !== old) await save([group, key], next);
															},
														},
														String(config[group]?.[key] ?? fallback) + ':' + saveState,
													),
												],
											},
											key,
										),
									),
									group === 'guardrails' &&
										jsxs('label', {
											children: [
												t('config.selfAuditMode'),
												' ',
												jsx('select', {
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
						children: [
							t('config.checkpointDirectory'),
							' ',
							jsx(
								'input',
								{
									type: 'text',
									defaultValue: config.checkpointDirectory ?? '',
									disabled,
									onBlur: ({ currentTarget }) => {
										if (currentTarget.value !== (config.checkpointDirectory ?? ''))
											void save('checkpointDirectory', currentTarget.value);
									},
								},
								(config.checkpointDirectory ?? '') + ':' + saveState,
							),
						],
					}),
					jsx('small', { style: muted, children: t('config.hotHelp') }),
				],
			});
		}

		function Audit({ audit, t, title = 'audit' }) {
			const [filter, setFilter] = useState('');
			const categories = Object.keys(audit.counts);
			const recent = audit.recent.filter((event) => !filter || event.type === filter);
			return jsxs('section', {
				children: [
					jsx('h4', { children: t(title) }),
					jsx('p', {
						children: categories.map((type) => t(type) + ' ' + (audit.counts[type] ?? 0)).join(' · '),
					}),
					audit.counts.sandbox_corrupted > 0 &&
						jsx('p', {
							style: { color: 'var(--dsw-alias-state-warning-primary)' },
							children: t('diagnose'),
						}),
					jsx('select', {
						'aria-label': t(title),
						value: filter,
						onChange: (e) => setFilter(e.currentTarget.value),
						children: [
							jsx('option', { value: '', children: t('filterAll') }),
							...categories.map((type) => jsx('option', { value: type, children: t(type) }, type)),
						],
					}),
					recent.length === 0
						? jsx('p', { style: muted, children: t('empty') })
						: jsx('ol', {
								style: { maxHeight: '16rem', overflowY: 'auto' },
								children: recent.map((event, index) => {
									const date = new Date(event.timestamp);
									return jsxs(
										'li',
										{
											children: [
												Number.isFinite(date.getTime()) &&
													jsxs('time', {
														dateTime: date.toISOString(),
														children: [date.toLocaleTimeString(), ' · '],
													}),
												t(event.type),
												event.tool && ' · ' + event.tool,
											],
										},
										index,
									);
								}),
							}),
				],
			});
		}

		// Store is independent of the main conversation. Only sidecar RPCs are called.
		function createSideChatStore(ctx) {
			const listeners = new Set();
			const locations = new Set();
			let state = {
				open: false,
				phase: 'idle',
				sessions: [],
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
			async function refresh() {
				const generation = epoch;
				try {
					const rows = await call('sidechatSessions', undefined, controller?.signal);
					if (generation !== epoch || !state.open) return;
					const sessions = Array.isArray(rows) ? rows : [];
					const target = sessions.some((row) => row.id === state.target) ? state.target : (sessions[0]?.id ?? '');
					// Never reuse a side-session after its target disappears.
					if (state.id && target !== state.target) {
						publish({ sessions });
						await select(target);
						return;
					}
					publish({ sessions, target, phase: 'ready' });
				} catch {
					if (generation === epoch && state.open) publish({ phase: 'offline' });
				}
			}
			async function open() {
				if (state.open) return;
				stop();
				controller = new AbortController();
				publish({ open: true, phase: 'loading' });
				await refresh();
			}
			async function close() {
				const id = state.id;
				stop();
				publish({ open: false, id: null, busy: false, messages: [], tools: [], phase: 'idle' });
				if (id)
					try {
						await call('sidechatClose', { sideSessionId: id });
					} catch {
						/* backend idle timeout is the final cleanup */
					}
			}
			async function select(target) {
				if (target === state.target) return;
				const id = state.id;
				stop();
				controller = new AbortController();
				publish({ target, id: null, busy: false, messages: [], tools: [], phase: 'ready' });
				if (id)
					try {
						await call('sidechatClose', { sideSessionId: id });
					} catch {
						/* idle expiry */
					}
			}
			async function poll(id, generation) {
				if (generation !== epoch || !state.open) return;
				try {
					const value = await call('sidechatPoll', { sideSessionId: id }, controller?.signal);
					if (generation !== epoch || !state.open || id !== state.id) return;
					publish({
						...(value?.context
							? {
									sessions: state.sessions.map((row) =>
										row.id === state.target ? { ...row, context: value.context } : row,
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
				if (!state.open || !state.target || state.busy || typeof prompt !== 'string' || !prompt.trim()) return;
				stop();
				controller = new AbortController();
				const generation = epoch,
					target = state.target,
					sideSessionId = state.id;
				publish({ busy: true, phase: 'ready', messages: [...state.messages, { role: 'user', text: prompt }] });
				try {
					// Do not abort admission on close: a late successful response is disposed below.
					const value = await call('sidechatAsk', {
						targetSessionId: target,
						...(sideSessionId ? { sideSessionId } : {}),
						prompt,
					});
					const id = value?.sideSessionId;
					if (!id) throw new Error('offline');
					if (generation !== epoch || !state.open) {
						try {
							await call('sidechatClose', { sideSessionId: id });
						} catch {}
						return;
					}
					publish({ id });
					await poll(id, generation);
				} catch {
					if (generation === epoch) publish({ busy: false, phase: 'offline' });
				}
			}
			function claim(location) {
				locations.add(location);
				publish({
					location: locations.has('overlay')
						? 'overlay'
						: locations.has('header')
							? 'header'
							: locations.has('dom')
								? 'dom'
								: 'page',
				});
				return () => {
					locations.delete(location);
					publish({
						location: locations.has('overlay')
							? 'overlay'
							: locations.has('header')
								? 'header'
								: locations.has('dom')
									? 'dom'
									: 'page',
					});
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
			border: '1px solid var(--dsw-alias-border-secondary, currentColor)',
			borderRadius: 10,
			padding: '10px 12px',
			background: 'var(--dsw-alias-bg-layer, transparent)',
		};
		const drawerStyle = {
			position: 'fixed',
			top: 'var(--dsh-frame-top-clearance, 0px)',
			right: 0,
			bottom: 0,
			zIndex: 1000,
			width: 'min(420px, 100vw)',
			background: 'var(--dsw-alias-bg-base, Canvas)',
			color: 'var(--dsw-alias-label-primary, CanvasText)',
			borderLeft: '1px solid var(--dsw-alias-border-secondary, currentColor)',
			boxShadow: '-8px 0 28px rgba(0,0,0,0.18)',
			display: 'flex',
			flexDirection: 'column',
			padding: 12,
			gap: 8,
			pointerEvents: 'auto',
		};
		function Gauge({ value, t }) {
			if (!value || value.used == null) return jsx('p', { style: muted, children: t('contextUnknown') });
			const color =
				value.level === 'trigger'
					? 'var(--dsw-alias-state-error-primary, currentColor)'
					: value.level === 'warning'
						? 'var(--dsw-alias-state-warning-primary, currentColor)'
						: 'var(--dsw-alias-state-success-primary, currentColor)';
			return jsxs('div', {
				style: cardStyle,
				children: [
					jsxs('div', {
						style: { display: 'flex', justifyContent: 'space-between', gap: 6 },
						children: [
							t('contextBudget'),
							`${Math.round(value.used / 1000)}K / ${Math.round(value.budget / 1000)}K · ${Math.round(value.ratio * 100)}%`,
						],
					}),
					jsxs('div', {
						role: 'progressbar',
						'aria-label': t('contextBudget'),
						'aria-valuemin': 0,
						'aria-valuemax': value.budget,
						'aria-valuenow': Math.min(value.used, value.budget),
						style: {
							position: 'relative',
							height: 8,
							borderRadius: 6,
							background: 'var(--dsw-alias-border-secondary, rgba(128,128,128,.22))',
							marginTop: 6,
						},
						children: [
							jsx('span', {
								style: {
									position: 'absolute',
									inset: '0 auto 0 0',
									width: `${Math.min(100, value.ratio * 100)}%`,
									background: color,
									borderRadius: 6,
								},
							}),
							...[value.warnRatio, value.triggerRatio].map((r, i) =>
								jsx(
									'span',
									{
										style: {
											position: 'absolute',
											top: -2,
											bottom: -2,
											left: `${100 * r}%`,
											width: 2,
											background: i
												? 'var(--dsw-alias-state-error-primary,currentColor)'
												: 'var(--dsw-alias-state-warning-primary,currentColor)',
										},
									},
									i,
								),
							),
						],
					}),
					value.level !== 'normal' &&
						jsx('small', {
							style: { color },
							children: t(value.level === 'trigger' ? 'compressHint' : 'contextWarn'),
						}),
				],
			});
		}
		function SwarmPanel({ sessions, t }) {
			if (!sessions?.length) return null;
			return jsx('section', {
				children: sessions.map((session) =>
					jsxs(
						'div',
						{
							style: { ...cardStyle, marginTop: 8 },
							children: [
								jsx('strong', { children: session.preset ?? session.id }),
								jsx(Gauge, { value: session.context, t }),
								jsx('h4', { children: t('swarmBoard') }),
								session.missingBillionTools?.length > 0 &&
									jsx('small', {
										style: muted,
										children: t('missingBili') + ': ' + session.missingBillionTools.join(', '),
									}),
								session.swarmPersistence &&
									jsx('small', { style: muted, children: t('journalMode') + ': ' + session.swarmPersistence }),
								session.verification?.completionIssue &&
									jsx('p', {
										role: 'alert',
										children: t('blockedAudit') + ': ' + session.verification.completionIssue,
									}),
								...(session.subagents?.length
									? [
											jsx('strong', { children: t('subagents') + ' (' + session.subagents.length + ')' }),
											...session.subagents.map((c) =>
												jsx(
													'small',
													{
														style: { display: 'block' },
														children: [c.id.slice(0, 12), c.role, c.status, c.recentAction]
															.filter(Boolean)
															.join(' · '),
													},
													c.id,
												),
											),
										]
									: []),
								!session.swarm?.tasks?.length && jsx('p', { style: muted, children: t('emptySwarm') }),
								...(session.swarm?.tasks ?? []).map((task) =>
									jsxs(
										'div',
										{
											style: { display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' },
											children: [
												jsx('code', { children: task.id }),
												task.role,
												task.status,
												task.verified ? t('verified') : null,
											],
										},
										task.id,
									),
								),
								...(session.swarm?.leases ?? []).map((lease) =>
									jsx(
										'small',
										{
											style: { display: 'block', ...muted },
											children: `${lease.taskId}: ${lease.writeScopes.join(', ') || lease.role}`,
										},
										lease.id,
									),
								),
							],
						},
						session.id,
					),
				),
			});
		}
		function SideChatDrawer({ sidechat, t, placement }) {
			const state = useSyncExternalStore(sidechat.subscribe, sidechat.getSnapshot);
			const [input, setInput] = useState('');
			const [copyFailed, setCopyFailed] = useState(false);
			if (state.location !== placement) return null;
			if (!state.open)
				return placement === 'page'
					? null
					: jsx('button', {
							type: 'button',
							'aria-label': t('sideChatTitle'),
							onClick: () => void sidechat.open(),
							style:
								placement === 'overlay'
									? { position: 'fixed', right: 12, top: '42%', zIndex: 999, pointerEvents: 'auto' }
									: undefined,
							children: t('sideChatTitle'),
						});
			const current = state.sessions.find((s) => s.id === state.target);
			const last = state.messages.filter((m) => m.role === 'assistant' && m.text).at(-1)?.text;
			return jsxs('aside', {
				role: 'dialog',
				'aria-label': t('sideChatTitle'),
				style: drawerStyle,
				children: [
					jsxs('header', {
						style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
						children: [
							jsxs('strong', { children: [t('sideChatTitle'), ' · ', t('readonlyBadge')] }),
							jsx('button', { type: 'button', onClick: () => void sidechat.close(), children: t('close') }),
						],
					}),
					jsxs('label', {
						children: [
							t('mainSession'),
							' ',
							jsx('select', {
								value: state.target,
								disabled: state.busy,
								onChange: (e) => void sidechat.select(e.currentTarget.value),
								style: { maxWidth: '100%' },
								children: state.sessions.map((row) =>
									jsx(
										'option',
										{ value: row.id, children: `${row.preset ?? ''} · ${row.id.slice(0, 12)}` },
										row.id,
									),
								),
							}),
						],
					}),
					jsx(Gauge, { value: current?.context, t }),
					jsxs('div', {
						style: { display: 'flex', gap: 4, flexWrap: 'wrap' },
						children: [
							...['chipProgress', 'chipSwarm', 'chipError', 'chipRisk'].map((key) =>
								jsx(
									'button',
									{
										type: 'button',
										disabled: state.busy || !state.target,
										onClick: () => void sidechat.ask(t(key)),
										children: t(key),
									},
									key,
								),
							),
							jsx('button', { type: 'button', onClick: () => void sidechat.refresh(), children: t('refresh') }),
						],
					}),
					state.phase === 'offline' && jsx('p', { role: 'alert', style: muted, children: t('sideUnavailable') }),
					state.phase === 'ready' && !state.target && jsx('p', { style: muted, children: t('noMainSession') }),
					jsx('div', {
						role: 'log',
						'aria-live': 'polite',
						style: { flex: 1, overflowY: 'auto', minHeight: 0, display: 'grid', gap: 8, alignContent: 'start' },
						children: state.messages.map((message, index) =>
							jsxs(
								'div',
								{
									style: cardStyle,
									children: [
										jsx('small', {
											style: muted,
											children: t(
												message.role === 'user'
													? 'you'
													: message.role === 'error'
														? 'sideUnavailable'
														: 'assistant',
											),
										}),
										jsx('div', {
											style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
											children: message.text,
										}),
									],
								},
								index,
							),
						),
					}),
					state.tools.length > 0 &&
						jsx('small', {
							style: muted,
							children: state.tools
								.slice(-3)
								.map((x) => `${x.tool}: ${x.state}`)
								.join(' · '),
						}),
					last &&
						jsx('button', {
							type: 'button',
							onClick: async () => {
								try {
									await navigator.clipboard.writeText(last);
									setCopyFailed(false);
								} catch {
									setCopyFailed(true);
								}
							},
							children: t('copyInstruction'),
						}),
					copyFailed && jsx('small', { role: 'alert', children: t('copyFailed') }),
					jsxs('form', {
						style: { display: 'flex', gap: 6 },
						onSubmit: (e) => {
							e.preventDefault();
							if (input.trim()) {
								void sidechat.ask(input);
								setInput('');
							}
						},
						children: [
							jsx('input', {
								value: input,
								onChange: (e) => setInput(e.currentTarget.value),
								placeholder: t('sidePlaceholder'),
								maxLength: 16000,
								style: { flex: 1, minWidth: 0 },
							}),
							jsx('button', {
								type: 'submit',
								disabled: state.busy || !state.target || !input.trim(),
								children: t(state.busy ? 'answering' : 'send'),
							}),
						],
					}),
				],
			});
		}

		// A DOM-only fallback, used only when no native overlay/header slot is mounted.
		// No extra browser module dependency and no direct main-session operations.
		function mountGlobalSideChatFallback(sidechat, locale, t) {
			if (typeof document === 'undefined') return () => {};
			if (!document.body) {
				let cleanup;
				const ready = () => {
					cleanup = mountGlobalSideChatFallback(sidechat, locale, t);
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
			const element = (tag, text, style) => {
				const el = document.createElement(tag);
				if (text != null) el.textContent = text;
				if (style)
					for (const [key, value] of Object.entries(style))
						el.style[key] =
							typeof value === 'number' && !['zIndex', 'flex', 'opacity', 'fontWeight', 'order'].includes(key)
								? value + 'px'
								: value;
				return el;
			};
			const button = (text, action) => {
				const b = element('button', text);
				b.type = 'button';
				b.addEventListener('click', action);
				return b;
			};
			const launch = button(t('sideChatTitle'), () => void sidechat.open());
			Object.assign(launch.style, { position: 'fixed', right: '12px', top: '42%', zIndex: 999 });
			host.append(launch);
			const drawer = element('aside', null, drawerStyle);
			drawer.setAttribute('role', 'dialog');
			drawer.setAttribute('aria-label', t('sideChatTitle'));
			drawer.tabIndex = -1;
			host.append(drawer);
			const heading = element('header', null, {
				display: 'flex',
				justifyContent: 'space-between',
				alignItems: 'center',
			});
			const title = element('strong'),
				close = button(t('close'), () => void sidechat.close());
			heading.append(title, close);
			drawer.append(heading);
			const label = element('label'),
				selector = element('select'),
				labelText = element('span');
			label.append(labelText, selector);
			drawer.append(label);
			selector.addEventListener('change', () => void sidechat.select(selector.value));
			const gauge = element('div', null, cardStyle),
				meter = element('progress');
			meter.style.width = '100%';
			const usage = element('small');
			gauge.append(usage, meter);
			drawer.append(gauge);
			const chips = element('div', null, { display: 'flex', gap: '4px', flexWrap: 'wrap' });
			const promptKeys = ['chipProgress', 'chipSwarm', 'chipError', 'chipRisk'];
			const prompts = promptKeys.map((key) => button(t(key), () => void sidechat.ask(t(key))));
			const refresh = button(t('refresh'), () => void sidechat.refresh());
			chips.append(...prompts, refresh);
			drawer.append(chips);
			const error = element('small');
			error.setAttribute('role', 'status');
			drawer.append(error);
			const log = element('div', null, {
				flex: '1',
				overflowY: 'auto',
				minHeight: '0',
				whiteSpace: 'pre-wrap',
				overflowWrap: 'anywhere',
			});
			log.setAttribute('role', 'log');
			log.setAttribute('aria-live', 'polite');
			drawer.append(log);
			const tools = element('small', null, muted);
			drawer.append(tools);
			let lastText = '';
			const copy = button(t('copyInstruction'), async () => {
				try {
					await navigator.clipboard.writeText(lastText);
				} catch {
					error.textContent = t('copyFailed');
				}
			});
			drawer.append(copy);
			const form = element('form', null, { display: 'flex', gap: '6px' }),
				input = element('input', null, { flex: '1', minWidth: '0' }),
				send = element('button', t('send'));
			input.placeholder = t('sidePlaceholder');
			input.maxLength = 16000;
			send.type = 'submit';
			form.append(input, send);
			drawer.append(form);
			form.addEventListener('submit', (event) => {
				event.preventDefault();
				if (input.value.trim() && !sidechat.getSnapshot().busy) {
					void sidechat.ask(input.value);
					input.value = '';
				}
			});
			let previousMessages,
				previousSessions,
				wasOpen = false;
			const render = () => {
				const state = sidechat.getSnapshot(),
					active = state.location === 'dom';
				launch.textContent = t('sideChatTitle');
				drawer.setAttribute('aria-label', t('sideChatTitle'));
				title.textContent = t('sideChatTitle') + ' · ' + t('readonlyBadge');
				close.textContent = t('close');
				labelText.textContent = t('mainSession') + ' ';
				promptKeys.forEach((key, index) => {
					prompts[index].textContent = t(key);
				});
				refresh.textContent = t('refresh');
				copy.textContent = t('copyInstruction');
				input.placeholder = t('sidePlaceholder');
				launch.hidden = !active || state.open;
				drawer.hidden = !active || !state.open;
				drawer.style.display = drawer.hidden ? 'none' : 'flex';
				if (drawer.hidden) {
					wasOpen = false;
					return;
				}
				if (!wasOpen) {
					wasOpen = true;
					drawer.focus();
				}
				if (previousSessions !== state.sessions) {
					previousSessions = state.sessions;
					selector.replaceChildren(
						...state.sessions.map((row) => {
							const o = element('option', `${row.preset ?? ''} · ${row.id.slice(0, 12)}`);
							o.value = row.id;
							return o;
						}),
					);
				}
				selector.value = state.target;
				selector.disabled = state.busy;
				const current = state.sessions.find((row) => row.id === state.target)?.context;
				meter.hidden = current?.used == null;
				meter.max = current?.budget ?? 200000;
				meter.value = Math.min(current?.used ?? 0, meter.max);
				usage.textContent =
					current?.used == null
						? t('contextUnknown')
						: `${t('contextBudget')}: ${Math.round(current.used / 1000)}K / ${Math.round(current.budget / 1000)}K · ${Math.round(current.ratio * 100)}%${current.level === 'trigger' ? ' · ' + t('compressHint') : current.level === 'warning' ? ' · ' + t('contextWarn') : ''}`;
				prompts.forEach((b) => (b.disabled = state.busy || !state.target));
				send.disabled = state.busy || !state.target;
				send.textContent = t(state.busy ? 'answering' : 'send');
				error.textContent =
					state.phase === 'offline'
						? t('sideUnavailable')
						: !state.target && state.phase === 'ready'
							? t('noMainSession')
							: '';
				if (previousMessages !== state.messages) {
					previousMessages = state.messages;
					const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
					log.replaceChildren(
						...state.messages.map((m) => {
							const card = element('div', null, { ...cardStyle, marginBottom: '8px' });
							card.append(
								element(
									'small',
									t(m.role === 'user' ? 'you' : m.role === 'error' ? 'sideUnavailable' : 'assistant'),
								),
								element('div', m.text),
							);
							return card;
						}),
					);
					if (atBottom) log.scrollTop = log.scrollHeight;
				}
				lastText = state.messages.filter((m) => m.role === 'assistant' && m.text).at(-1)?.text ?? '';
				copy.hidden = !lastText;
				tools.textContent = state.tools
					.slice(-3)
					.map((x) => `${x.tool}: ${x.state}`)
					.join(' · ');
			};
			drawer.addEventListener('keydown', (event) => {
				if (event.key === 'Escape') {
					event.preventDefault();
					void sidechat.close();
				}
			});
			const release = sidechat.claim('dom'),
				off = sidechat.subscribe(render);
			const offLocale = locale.subscribe?.(() => {
				previousMessages = undefined;
				render();
			});
			render();
			return () => {
				off();
				offLocale?.();
				release();
				host.remove();
			};
		}

		function Powerpack({ view, form, t, status, sidechat }) {
			const snapshot = useSyncExternalStore(status.subscribe, status.getSnapshot);
			if (view === 'summary') return jsx(Health, { snapshot, t });
			return jsxs('div', {
				children: [
					jsx(Settings, { form, t }),
					sidechat &&
						snapshot.value?.capabilities?.sideChat &&
						jsx('button', {
							type: 'button',
							onClick: () => void sidechat.open(),
							children: t('sideChatTitle'),
						}),
					sidechat && jsx(SideChatDrawer, { sidechat, t, placement: 'page' }),
					jsx(SwarmPanel, { sessions: snapshot.value?.sessions, t }),
					snapshot.value?.policyAudit && jsx(Audit, { audit: snapshot.value.policyAudit, t, title: 'policyAudit' }),
					jsx('h4', { children: t('permission') }),
					jsx('dl', {
						children: recommendations.map(([preset, permission]) =>
							jsxs(
								'div',
								{
									children: [
										jsxs('dt', { children: [jsx('code', { children: preset }), ' · ', t(preset)] }),
										jsx('dd', { children: jsx('code', { children: permission }) }),
									],
								},
								preset,
							),
						),
					}),
					snapshot.value?.audit && jsx(Audit, { audit: snapshot.value.audit, t }),
					jsx('p', { style: muted, children: t('tools') }),
				],
			});
		}

		function apply(ctx) {
			const t = ctx.locale.bind(LOCALE);
			const status = statusStore(ctx);
			const sidechat = createSideChatStore(ctx);
			ctx.effect(() => ctx.locale.register(LOCALE, { zh, en }), 'powerpack: locales');
			ctx.effect(
				() =>
					ctx.configForms.whileServed([NAMESPACE], () =>
						ctx.slots.inject('plugins.item', () =>
							ctx.slots.register(
								{
									name: 'plugins.item',
									id: NAMESPACE,
									order: 900,
									label: () => t('title'),
									locale: LOCALE,
									inject: () => ({ status, sidechat }),
								},
								Powerpack,
							),
						),
					),
				'powerpack: plugins page',
			);
			// Use the native global overlay or conversation header; page is the final fallback.
			if (typeof ctx.slots?.inject === 'function')
				for (const [slot, placement] of [
					['shell.overlay', 'overlay'],
					['conversation.session.header.actions', 'header'],
				]) {
					try {
						ctx.effect(
							() =>
								ctx.slots.inject(slot, () => {
									const release = sidechat.claim(placement);
									try {
										const dispose = ctx.slots.register(
											{
												name: slot,
												id: NAMESPACE + '-sidechat',
												order: 900,
												locale: LOCALE,
												inject: () => ({ sidechat }),
											},
											(props) => jsx(SideChatDrawer, { ...props, placement }),
										);
										return () => {
											release();
											if (typeof dispose === 'function') dispose();
										};
									} catch (error) {
										release();
										throw error;
									}
								}),
							'powerpack: sidechat ' + placement,
						);
					} catch {
						/* unavailable native slot: page remains usable */
					}
				}
			ctx.effect(() => mountGlobalSideChatFallback(sidechat, ctx.locale, t), 'powerpack: global SideChat fallback');
			ctx.effect(() => () => sidechat.dispose(), 'powerpack: sidechat cleanup');
		}

		return {
			[Symbol.toStringTag]: 'Module',
			apply,
			name: NAMESPACE,
			inject: ['slots', 'locale', 'configForms'],
		};
	},
});
