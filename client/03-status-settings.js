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
											...(group !== 'swarm' ? [] : ['scoutModel', 'workerModel'].map(key => {
											const value = config.swarm?.[key] ?? '';
											return row('config.' + key, jsx('input', {
												type: 'text', defaultValue: value, disabled, style: ui.input,
												placeholder: t('swarmModelHint'), 'aria-label': t('config.' + key),
												onKeyDown: ({ key, currentTarget }) => { if (key === 'Enter') currentTarget.blur(); },
												async onBlur({ currentTarget: input }) {
													const next = input.value.trim();
													input.value = next;
													if (next !== value && !(await save(['swarm', key], next))) input.value = value;
												},
											}, value), key === 'workerModel' ? { help: 'swarmRouteHelp' } : {});
										})),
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
