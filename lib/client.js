window.__ModuleLoader__.load({
	id: '@local/dsh-powerpack',
	factory(require) {
		const { useEffect, useRef, useState, useSyncExternalStore } = require('react');
		const { jsx, jsxs } = require('react/jsx-runtime');
		const NAMESPACE = 'powerpack';
		const LOCALE = 'plugins.powerpack';
		const translations = {
			sideChatTitle: ['SideChat', '伴生聊天'],
			readonlyBadge: ['Read-only', '只读'],
			close: ['Close', '关闭'],
			mainSession: ['Main session', '主会话'],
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
			copiedInstruction: ['✓ Copied. Paste into the main session.', '✓ 已复制（可手动粘贴到主会话）'],
			sideEmptyHint: [
				'I observe the main session read-only. Its work and cache stay intact. Choose a shortcut or ask a question.',
				'我以只读方式观察当前主会话，任务和缓存保持原样。点上方芯片或直接提问。',
			],
			settings: ['Settings', '设置'],
			saving: ['Saving…', '保存中…'],
			saved: ['✓ Saved', '✓ 已保存'],
			invalidNumber: ['Enter a number within the field range.', '请输入范围内的有效数值。'],
			invalidRatios: [
				'The warning ratio must be at or below the trigger ratio.',
				'预警比例必须小于或等于触发比例。',
			],
			morePresets: ['Specialized and advanced presets (7)', '更多专项与进阶预设（7 档）'],
			security: ['Security and audit', '安全与审计'],
			chipProgress: ['Current progress', '当前进度'],
			chipSwarm: ['Swarm status', '蜂群状态'],
			webSearchTitle: ['Web search', '联网搜索'],
			searchUnverified: ['Provider detected; connectivity not checked', '已检测到搜索源，未测试连通性'],
			searchStock: ['Default DeepSeek provider; connectivity not checked', '使用 DeepSeek 默认搜索源，未测试连通性'],
			searchNone: ['No enabled search provider detected', '未检测到启用的搜索源'],
			searchNotRegistered: ['Plugin enabled, but the provider did not register', '插件已启用，但搜索源未注册'],
			searchEndpoint: ['SearXNG needs a valid endpoint', 'SearXNG 需要有效的实例地址'],
			searchEndpointHint: ['Set the SearXNG base URL in its settings or via SEARXNG_URL.', '请在 SearXNG 插件中设置实例地址，或设置 SEARXNG_URL。'],
			searchSelection: ['Provider indicated by profile:', '配置指向的搜索源：'],
			searchInventory: ['Enabled search plugins:', '已启用的搜索插件：'],
			searchInactive: ['Disabled search plugins:', '已禁用的搜索插件：'],
			searchDisabled: ['Disabled', '已关闭'],
			searchUnknown: ['Search status unknown', '搜索状态未知'],
			searchMismatch: ['Configured provider not detected', '未检测到指定的搜索源'],
			searchAmbiguous: ['Multiple possible search providers', '检测到多个候选搜索源'],
			searchResolve: ['Set web.searchProvider in the Web profile or disable unwanted providers.', '请在 Web 配置中指定 web.searchProvider，或禁用不需要的搜索源。'],
			searchManage: ['Manage the provider in its own plugin settings.', '请在对应插件页修改搜索源设置。'],
			searchCopy: ['Copy command', '复制命令'],
			searchCopied: ['Copied', '已复制'],
			searchCopyFailed: ['Clipboard unavailable; select and copy the command.', '剪贴板不可用，请选中命令手动复制。'],
			searchWarn: ['Check search configuration', '请检查搜索配置'],
			reviewNote: ['Review', '评审意见'],
			chipError: ['Analyze recent errors', '最近报错分析'],
			chipRisk: ['Assess change risks', '改动风险评估'],
			refresh: ['Refresh', '刷新'],
			sideUnavailable: ['SideChat unavailable or not authorized.', '伴生聊天不可用或未获授权。'],
			noMainSession: ['No active main session.', '没有活跃的主会话。'],
			you: ['You', '你'],
			assistant: ['Advisor', '顾问'],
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
				'SideChat is off by default because this DSH build provides no native owner auth. For local single-user use, enable the legacy option in Advanced settings.',
				'当前 DSH 未提供原生 owner 鉴权，SideChat 已按安全默认关闭。若仅在本机单人使用，可在「高级设置 → 功能开关」开启旧版兼容项。',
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
			advanced: ['Advanced settings', '高级设置'],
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
			['pp-brief', 'workspace-write'],
			['pp-build', 'workspace-write'],
			['pp-review', 'read-only / readonly-batch'],
			['pp-swarm-full', 'workspace-write'],
		];
		const specializedPresets = [
			['pp-architect', 'read-only'],
			['pp-self-audit', 'workspace-write'],
			['pp-batch', 'workspace-batch'],
			['pp-swarm-scout', 'readonly-batch'],
			['pp-swarm-lite', 'workspace-write'],
			['pp-swarm-auto', 'workspace-batch'],
			['pp-delegate', 'workspace-write'],
		];
		const loading = { phase: 'loading' };
		const muted = { color: 'var(--dsw-alias-label-secondary)' };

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
				nudge() {
					if (!controller) return;
					clearTimeout(timer);
					void refresh(controller.signal);
				},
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
					['ambiguous-risk', 'configuration-mismatch', 'endpoint-required', 'no-provider', 'provider-not-registered'].includes(search?.state) &&
						t('searchWarn'),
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
			const labels = { 'configured-unverified': 'searchUnverified', 'stock-selected': 'searchStock', disabled: 'searchDisabled',
				unknown: 'searchUnknown', 'configuration-mismatch': 'searchMismatch', 'ambiguous-risk': 'searchAmbiguous',
				'endpoint-required': 'searchEndpoint', 'no-provider': 'searchNone', 'provider-not-registered': 'searchNotRegistered' };
			const warning = ['ambiguous-risk', 'configuration-mismatch', 'endpoint-required', 'no-provider', 'provider-not-registered'].includes(search.state);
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
			return jsxs('section', { style: { ...cardStyle, ...ui.stack }, children: [
				jsxs('div', { style: ui.row, children: [
					jsx('h4', { style: ui.title, children: t('webSearchTitle') }),
					jsx('span', { style: { ...ui.badge, ...(warning ? ui.warn : muted) },
						children: t(labels[search.state] ?? 'searchUnknown') }),
				] }),
				['ambiguous-risk', 'configuration-mismatch'].includes(search.state) &&
					jsx('p', { role: 'alert', style: ui.warn, children: t('searchResolve') }),
				search.state === 'endpoint-required' && jsx('p', { role: 'alert', style: ui.warn, children: t('searchEndpointHint') }),
				selection && jsx('small', { style: muted, children: t('searchSelection') + ' ' + selection }),
				enabledPlugins.length > 0 && jsx('small', { style: muted, children: t('searchInventory') + ' ' + enabledPlugins.join(', ') }),
				disabledPlugins.length > 0 && jsx('small', { style: muted, children: t('searchInactive') + ' ' + disabledPlugins.join(', ') }),
				search.state === 'configured-unverified' && jsx('small', { style: muted, children: t('searchManage') }),
				['stock-selected', 'no-provider'].includes(search.state) && searchOptions.filter((name) => !search.installedProviders?.includes(name)).map((name) => {
					const command = 'dsh plugin --profile web add ' + name;
					return jsxs('div', { style: ui.row, children: [
						jsx('code', { style: { overflowWrap: 'anywhere' }, children: command }),
						jsx('button', { type: 'button', style: ui.btn, onClick: () => void copy(name, command),
							children: t(feedback === name ? 'searchCopied' : 'searchCopy') }),
					] }, name);
				}),
				feedback === 'failed' && jsx('small', { role: 'alert', style: ui.error, children: t('searchCopyFailed') }),
			] });
		}
		function Settings({ form, t, launcher, sideChatAuth, onMutate }) {
			const [feedback, setFeedback] = useState('');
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
				setFeedback(accepted ? 'saved' : 'saveFailed');
				return accepted;
			}
			function checkbox(path, value, label, help) {
				return jsxs(
					'label',
					{
						children: [
							jsx('input', {
								type: 'checkbox',
								checked: value,
								disabled,
								'aria-describedby': help,
								onChange: ({ currentTarget }) => save(path, currentTarget.checked),
							}),
							' ',
							t(label),
						],
					},
					path.at(-1),
				);
			}
			function numberField(path, value, label, min, max, step) {
				const key = path.at(-1);
				return jsxs(
					'label',
					{
						style: ui.row,
						children: [
							t(label),
							jsx(
								'input',
								{
									type: 'number',
									min,
									max,
									step,
									defaultValue: value,
									disabled,
									style: { ...ui.input, width: '8em' },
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
						],
					},
					key,
				);
			}
			function legacyToggle() {
				const mode = sideChatAuth?.mode;
				return jsxs(
					'div',
					{
						style: { display: 'grid', gap: 4, marginLeft: 18 },
						children: [
							jsxs('label', {
								children: [
									jsx('input', {
										type: 'checkbox',
										checked: config.features?.allowLegacyLocalSideChat ?? false,
										disabled: disabled || !(config.features?.sideChat ?? true),
										'aria-describedby': 'powerpack-legacy-sidechat-help',
										onChange: async ({ currentTarget }) => {
											if (await save(['features', 'allowLegacyLocalSideChat'], currentTarget.checked))
												onMutate?.();
										},
									}),
									' ',
									t('config.allowLegacyLocalSideChat'),
								],
							}),
							jsx('small', {
								id: 'powerpack-legacy-sidechat-help',
								style: mode === 'legacy-local-opt-in' ? ui.warn : muted,
								children: t(mode === 'native-owner' ? 'sideChatNativeOwned' : 'sideChatLegacyHelp'),
							}),
							mode === 'non-loopback-denied' &&
								jsx('small', { role: 'alert', style: ui.warn, children: t('sideChatNonLoopback') }),
						],
					},
					'legacy-sidechat',
				);
			}
			return jsxs('section', {
				style: { ...cardStyle, ...ui.stack },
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
					checkbox(
						['pinExploreSubagentReadonly'],
						config.pinExploreSubagentReadonly ?? true,
						'pin',
						'powerpack-pin-help',
					),
					jsx('small', { id: 'powerpack-pin-help', style: muted, children: t('pinHelp') }),
					numberField(['auditRingSize'], config.auditRingSize ?? 200, 'ring', 1, 1000, 1),
					sideChatAuth?.mode === 'principal-missing' &&
						jsx('small', { style: { ...muted, display: 'block' }, children: t('sideChatLegacyBanner') }),
					jsxs('details', {
						children: [
							jsx('summary', { style: ui.summary, children: t('advanced') }),
							jsxs('div', {
								style: ui.inset,
								children: [
									...Object.entries(groups).map(([group, fields]) =>
										jsxs(
											'fieldset',
											{
												style: ui.fieldset,
												children: [
													jsx('legend', { children: t('config.' + group) }),
													...Object.entries(fields).flatMap(([key, fallback]) => {
														const box = checkbox(
															[group, key],
															config[group]?.[key] ?? fallback,
															'config.' + key,
														);
														if (group !== 'features' || key !== 'sideChat') return [box];
														return [box, legacyToggle()];
													}),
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
															style: ui.row,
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
										style: ui.row,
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
						const rows = recent.map(({ timestamp, type, tool }, index) => {
							const time = new Date(timestamp);
							return jsx(
								'li',
								{
									children: [Number.isFinite(time.getTime()) && time.toLocaleTimeString(), t(type), tool]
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
				if (!state.open || state.busy) return;
				const generation = epoch;
				try {
					const rows = await call('sidechatSessions', undefined, controller?.signal);
					if (generation !== epoch || !state.open) return;
					const sessions = Array.isArray(rows) ? rows : [];
					const target = sessions.some((row) => row.id === state.target) ? state.target : (sessions[0]?.id ?? '');
					if (target !== state.target && state.target) {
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
			async function select(target) {
				if (!state.open || state.busy || target === state.target) return;
				const id = state.id;
				stop();
				controller = new AbortController();
				publish({ target, id: null, busy: false, messages: [], tools: [], phase: 'ready' });
				await closeRemote(id);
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
											? { ...row, context: value.context ?? row.context,
												hasRecentError: value.hasRecentError ?? row.hasRecentError }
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
					sideSessionId = state.id;
				publish({ busy: true, phase: 'ready', messages: [...state.messages, { role: 'user', text: prompt }] });
				try {
					const value = await call('sidechatAsk', {
						targetSessionId: target,
						...(sideSessionId ? { sideSessionId } : {}),
						prompt,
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
				const location = ['overlay', 'header', 'dom'].find((place) => locations.has(place)) ?? 'page';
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
				background: 'var(--dsw-alias-brand-primary, Highlight)',
				color: 'var(--dsw-alias-bg-base, HighlightText)',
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
				background: 'var(--dsw-alias-bg-base, Canvas)',
				color: 'inherit',
				border: cardStyle.border,
			},
			fieldset: { ...cardStyle, display: 'grid', gap: 6, margin: 0, minWidth: 0 },
			summary: { ...muted, cursor: 'pointer', fontSize: 12 },
			inset: { display: 'grid', gap: 8, marginTop: 8 },
			success: { color: 'var(--dsw-alias-state-success-primary, currentColor)' },
			warn: { color: 'var(--dsw-alias-state-warning-primary, currentColor)' },
			error: { color: 'var(--dsw-alias-state-error-primary, currentColor)' },
			bubbleUser: {
				...cardStyle,
				marginLeft: '14%',
				borderColor: 'var(--dsw-alias-brand-primary, var(--dsw-alias-border-secondary, currentColor))',
			},
			bubbleAdvisor: { ...cardStyle, marginRight: '8%' },
			bubbleError: { ...cardStyle, borderColor: 'var(--dsw-alias-state-error-primary, currentColor)' },
			presetGrid: { display: 'grid', gap: 6, margin: 0 },
			auditList: { maxHeight: '16rem', overflowY: 'auto', margin: 0 },
			flush: { margin: 0 },
			log: { flex: 1, overflowY: 'auto', minHeight: 0, display: 'grid', gap: 8, alignContent: 'start' },
			message: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
			meter: { width: '100%', accentColor: 'var(--dsw-alias-brand-primary, Highlight)' },
			compose: { display: 'flex', gap: 6 },
		};
		const drawerStyle = {
			position: 'fixed',
			top: 'var(--dsh-frame-top-clearance, 0px)',
			right: 0,
			bottom: 0,
			zIndex: 1000,
			width: 'min(440px, 100vw)',
			boxSizing: 'border-box',
			overflowY: 'auto',
			background: 'var(--dsw-alias-bg-base, Canvas)',
			color: 'var(--dsw-alias-label-primary, CanvasText)',
			borderLeft: '1px solid var(--dsw-alias-border-secondary, currentColor)',
			boxShadow: '-8px 0 28px rgba(0,0,0,0.18)',
			flexDirection: 'column',
			padding: 12,
			gap: 8,
			pointerEvents: 'auto',
		};
		function makeElement(doc, tag, text, style = {}) {
			const node = doc.createElement(tag);
			if (text != null) node.textContent = text;
			for (const [key, value] of Object.entries(style)) {
				node.style[key] =
					typeof value === 'number' && !['zIndex', 'flex', 'fontWeight'].includes(key) ? value + 'px' : value;
			}
			return node;
		}
		function mountGauge(host) {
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
			host.append(label, track, hint);
			return (value, t) => {
				track.hidden = value?.used == null;
				label.textContent = track.hidden
					? t('contextUnknown')
					: `${t('contextBudget')} · ${Math.round(value.used / 1000)}K / ${Math.round(value.budget / 1000)}K · ${Math.round(value.ratio * 100)}%`;
				const level = value?.level;
				hint.textContent = level === 'trigger' ? t('compressHint') : level === 'warning' ? t('contextWarn') : '';
				hint.style.color = (level === 'trigger' ? ui.error : ui.warn).color;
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
												task.reviewNote && jsx('span', { style: { flexBasis: '100%', marginLeft: 12,
													overflowWrap: 'anywhere', ...(task.status === 'changes_requested' ? ui.warn : muted) },
													children: t('reviewNote') + ': ' + task.reviewNote }),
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
		const chipKeys = ['chipProgress', 'chipSwarm', 'chipError', 'chipRisk', 'chipSteer'];
		const launcherStyle = { position: 'fixed', right: 12, top: '42%', zIndex: 999, pointerEvents: 'auto' };
		const sessionLabel = (row) => [row.preset, row.id.slice(0, 12)].filter(Boolean).join(' · ');

		// Both host slots and the DOM fallback share the same drawer and event handlers.
		function mountSideChat(host, { sidechat, status: statusSource, locale, t }, placement) {
			const element = (tag, text, style) => makeElement(host.ownerDocument, tag, text, style);
			const authMode = () => statusSource?.getSnapshot?.()?.value?.sideChatAuth?.mode ?? '';
			let statusOff = null;
			const syncStatus = (open) => {
				if (open && !statusOff) statusOff = statusSource?.subscribe?.(render);
				else if (!open && statusOff) {
					statusOff();
					statusOff = null;
				}
			};
			const button = (action, style = ui.btn) => {
				const el = element('button', null, style);
				el.type = 'button';
				el.addEventListener('click', action);
				return el;
			};
			const launch = button(() => void sidechat.open(), {
				...ui.btnPrimary,
				...(placement === 'header' ? {} : launcherStyle),
			});
			const drawer = element('aside', null, drawerStyle);
			drawer.setAttribute('role', 'dialog');
			drawer.tabIndex = -1;
			host.append(launch, drawer);

			const heading = element('header', null, ui.row);
			const title = element('strong');
			const badge = element('span', null, { ...ui.badge, ...ui.success });
			const compatBadge = element('span', null, { ...ui.badge, ...ui.warn });
			compatBadge.textContent = t('legacyCompatBadge');
			const close = button(() => void sidechat.close());
			heading.append(title, badge, compatBadge, close);
			const label = element('label', null, ui.row);
			const selector = element('select', null, ui.input);
			const labelText = element('span');
			label.append(labelText, selector);
			selector.addEventListener('change', () => void sidechat.select(selector.value));

			const gauge = element('div', null, cardStyle);
			const updateGauge = mountGauge(gauge);

			const chips = element('div', null, ui.flow);
			const prompts = chipKeys.map((key) =>
				button(() => void sidechat.ask(t(key === 'chipSteer' ? 'chipSteerPrompt' : key)), ui.chip),
			);
			const refresh = button(() => void sidechat.refresh());
			chips.append(...prompts, refresh);
			const status = element('small', null, muted);
			status.setAttribute('role', 'status');
			const offline = element('small', null, ui.error);
			offline.setAttribute('role', 'alert');
			const log = element('div', null, ui.log);
			log.setAttribute('role', 'log');
			log.setAttribute('aria-live', 'polite');
			const tools = element('small', null, muted);
			const copyError = element('small', null, ui.error);
			copyError.setAttribute('role', 'alert');

			let copyState = '',
				copyTimer,
				copyGeneration = 0,
				lastText = '';
			const copy = button(async () => {
				const generation = ++copyGeneration;
				clearTimeout(copyTimer);
				try {
					await navigator.clipboard.writeText(lastText);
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
			});
			function updateCopy() {
				copy.hidden = !lastText;
				copy.disabled = sidechat.getSnapshot().busy;
				copy.textContent = t(copyState === 'copiedInstruction' ? copyState : 'copyInstruction');
				copyError.textContent = copyState === 'copyFailed' ? t('copyFailed') : '';
			}
			function resetCopy() {
				++copyGeneration;
				clearTimeout(copyTimer);
				copyState = '';
			}

			const form = element('form', null, ui.compose);
			const input = element('input', null, { ...ui.input, flex: 1, minWidth: 0 });
			const send = element('button', null, ui.btnPrimary);
			input.maxLength = 16000;
			send.type = 'submit';
			form.append(input, send);
			form.addEventListener('submit', (event) => {
				event.preventDefault();
				if (send.disabled) return;
				const prompt = input.value;
				input.value = '';
				void sidechat.ask(prompt);
			});
			drawer.append(heading, label, gauge, chips, status, offline, log, tools, copy, copyError, form);
			drawer.addEventListener('keydown', (event) => {
				if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					void sidechat.close();
				}
			});

			let previousMessages,
				previousSessions,
				previousPhase,
				previousTarget,
				wasOpen = false,
				opener;
			function updateSend() {
				const state = sidechat.getSnapshot();
				send.disabled = state.busy || state.phase !== 'ready' || !state.target || !input.value.trim();
			}
			input.addEventListener('input', updateSend);
			function render() {
				const state = sidechat.getSnapshot();
				const active = state.location === placement;
				const open = active && state.open;
				syncStatus(open);
				launch.textContent = t('sideChatTitle');
				launch.hidden = !active || open || placement === 'page';
				const focused = drawer.contains(host.ownerDocument.activeElement);
				drawer.style.display = open ? 'flex' : 'none';
				if (!open) {
					if (wasOpen) {
						if (!state.open && focused)
							(opener?.isConnected && opener !== host.ownerDocument.body ? opener : launch).focus();
						wasOpen = false;
						input.value = '';
						resetCopy();
					}
					return;
				}
				const focus = !wasOpen;
				if (focus) {
					wasOpen = true;
					opener = host.ownerDocument.activeElement;
				}
				drawer.setAttribute('aria-label', t('sideChatTitle'));
				title.textContent = t('sideChatTitle');
				badge.textContent = t('readonlyBadge');
				compatBadge.textContent = t('legacyCompatBadge');
				compatBadge.hidden = authMode() !== 'legacy-local-opt-in';
				close.textContent = t('close');
				labelText.textContent = t('mainSession');
				selector.disabled = state.busy || state.phase !== 'ready' || !state.sessions.length;
				if (previousSessions !== state.sessions) {
					previousSessions = state.sessions;
					selector.replaceChildren(
						...state.sessions.map((row) => {
							const option = element('option', sessionLabel(row));
							option.value = row.id;
							return option;
						}),
					);
				}
				selector.value = state.target;
				const main = state.sessions.find((row) => row.id === state.target);
				updateGauge(main?.context, t);
				chipKeys.forEach((key, index) => {
					prompts[index].textContent = t(key);
					prompts[index].style.borderColor = main?.hasRecentError && (key === 'chipError' || key === 'chipSteer')
						? 'var(--dsw-alias-state-warning-primary)' : '';
					prompts[index].disabled = state.busy || state.phase !== 'ready' || !state.target;
				});
				refresh.textContent = t('refresh');
				refresh.disabled = state.busy || state.phase === 'loading';
				status.textContent = state.busy
					? t('answering')
					: state.phase === 'loading'
						? t('loading')
						: state.phase === 'ready' && !state.target
							? t('noMainSession')
							: '';
				offline.textContent = state.phase === 'offline' ? t('sideUnavailable') : '';

				if (previousTarget !== state.target) {
					input.value = '';
					resetCopy();
				}
				previousTarget = state.target;
				if (previousMessages !== state.messages || previousPhase !== state.phase) {
					previousMessages = state.messages;
					previousPhase = state.phase;
					const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
					const bubbles = state.messages.map(({ role, text }) => {
						const [name, style] =
							role === 'user'
								? ['you', ui.bubbleUser]
								: role === 'error'
									? ['sideUnavailable', ui.bubbleError]
									: ['assistant', ui.bubbleAdvisor];
						const bubble = element('div', null, style);
						bubble.append(element('small', t(name), muted), element('div', text, ui.message));
						return bubble;
					});
					if (state.phase === 'ready' && state.target && !bubbles.length)
						bubbles.push(element('p', t('sideEmptyHint'), muted));
					log.replaceChildren(...bubbles);
					if (atBottom) log.scrollTop = log.scrollHeight;
				}
				const answer = state.messages.findLast((m) => m.role === 'assistant' && m.text)?.text ?? '';
				if (lastText !== answer) resetCopy();
				lastText = answer;
				updateCopy();
				tools.textContent = state.tools
					.slice(-3)
					.map(({ tool, state }) => `${tool}: ${state}`)
					.join(' · ');
				input.placeholder = t('sidePlaceholder');
				input.setAttribute('aria-label', t('sidePlaceholder'));
				input.disabled = state.phase !== 'ready' || !state.target;
				send.textContent = t('send');
				updateSend();
				if (focus) drawer.focus();
			}
			const off = sidechat.subscribe(render);
			const offLocale = locale.subscribe?.(() => {
				previousMessages = undefined;
				render();
			});
			render();
			return () => {
				off();
				statusOff?.();
				statusOff = null;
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
			useEffect(() => mountSideChat(ref.current, drawerProps, placement), [drawerProps, placement]);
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

		function Powerpack({ view, form, t, status, drawerProps }) {
			const snapshot = useSyncExternalStore(status.subscribe, status.getSnapshot);
			if (view === 'summary') return jsx(Health, { snapshot, t });
			const value = snapshot.value;
			const launcher =
				drawerProps &&
				value?.capabilities?.sideChat &&
				jsx('button', {
					type: 'button',
					style: ui.btnPrimary,
					onClick: () => void drawerProps.sidechat.open(),
					children: t('sideChatTitle'),
				});
			return jsxs('div', {
				style: ui.stack,
				children: [
					jsx(Settings, { form, t, launcher, sideChatAuth: value?.sideChatAuth, onMutate: () => status.nudge() }),
					jsx(SearchCard, { search: value?.search, t }),
					drawerProps && jsx(SideChatDrawer, { drawerProps, placement: 'page' }),
					jsx(SwarmPanel, { sessions: value?.sessions, t }),
					jsxs('section', {
						style: { ...cardStyle, ...ui.inset },
						children: [
							jsx('h4', { style: ui.title, children: t('permission') }),
							jsx(PresetList, { rows: primaryPresets, t }),
							jsxs('details', {
								children: [
									jsx('summary', { style: ui.summary, children: t('morePresets') }),
									jsx('div', { style: ui.inset, children: jsx(PresetList, { rows: specializedPresets, t }) }),
								],
							}),
						],
					}),
					jsx(Audit, { policy: value?.policyAudit, native: value?.audit, t }),
				],
			});
		}

		function apply(ctx) {
			const t = ctx.locale.bind(LOCALE);
			const status = statusStore(ctx);
			const sidechat = createSideChatStore(ctx);
			const drawerProps = { sidechat, status, locale: ctx.locale, t };
			const messages = (index) =>
				Object.fromEntries(Object.entries(translations).map(([key, texts]) => [key, texts[index]]));
			ctx.effect(() => ctx.locale.register(LOCALE, { en: messages(0), zh: messages(1) }), 'powerpack: locales');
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
									inject: () => ({ status, drawerProps }),
								},
								Powerpack,
							),
						),
					),
				'powerpack: plugins page',
			);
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
												inject: () => ({ drawerProps }),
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
			ctx.effect(() => mountGlobalSideChatFallback(drawerProps), 'powerpack: global SideChat fallback');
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
