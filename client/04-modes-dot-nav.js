// @client-section 7
const dotPanelId = 'powerpack-dot';
const validDotId = (id) => typeof id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id);
const selectablePresets = new Set(['pp-chat', ...[...primaryPresets, ...specializedPresets].map(([id]) => id)]);
const readonlyPresets = new Set(['pp-chat', 'pp-review', 'pp-architect', 'pp-swarm-scout']);
const handoffPresets = new Set(['pp-build', 'pp-self-audit', 'pp-swarm-lite', 'pp-swarm-full', 'pp-brief']);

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
	const handoffNotices = new Map(), handoffListeners = new Set();
	const handoffRequests = new Map();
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
	function setHandoffNotice(id, notice) {
		if (notice) handoffNotices.set(id, notice);
		else handoffNotices.delete(id);
		if (handoffNotices.size > 16) handoffNotices.delete(handoffNotices.keys().next().value);
		for (const notify of handoffListeners) notify();
	}
	function waitForHandoffFrame() {
		return new Promise(resolve => {
			if (typeof globalThis.requestAnimationFrame !== 'function') {
				queueMicrotask(resolve);
				return;
			}
			// A background window may suspend animation frames.
			const timeout = setTimeout(() => {
				globalThis.cancelAnimationFrame?.(frame);
				resolve();
			}, 50);
			const frame = globalThis.requestAnimationFrame(() => {
				clearTimeout(timeout);
				resolve();
			});
		});
	}
	async function handoff(sourceSessionId) {
		const saved = savedMode();
		const targetPreset = handoffPresets.has(saved) ? saved : 'pp-build';
		const result = await ctx.get('connection')?.rpc?.call('/api', NAMESPACE + '/chatHandoff',
			{ args: { request: { sourceSessionId, targetPreset } } });
		const { accepted, sessionId, brief } = result?.value ?? {};
		if (!result?.ok || !accepted || !validDotId(sessionId) || typeof brief !== 'string')
			throw result?.error ?? new Error('Chat handoff unavailable');
		cacheSelection(sessionId, targetPreset);
		const saveManual = () => setHandoffNotice(sessionId, { key: 'chatHandoffManual', brief });
		if (activeMainId(ctx) !== sourceSessionId) return saveManual();
		try {
			await ctx.get('uiWorkspace').openSession(sessionId);
		} catch (error) {
			saveManual();
			throw error;
		}
		let targetActive = activeMainId(ctx) === sessionId;
		for (let attempt = 0; attempt < 5; attempt++) {
			await waitForHandoffFrame();
			const active = activeMainId(ctx);
			if (active !== sessionId) {
				if (targetActive || active) return saveManual();
				continue;
			}
			targetActive = true;
			if (fillMainComposer(ctx, brief, { append: true, expectedSessionId: sessionId })) return;
		}
		if (activeMainId(ctx) !== sessionId || globalThis.document?.visibilityState === 'hidden') return saveManual();
		try {
			await navigator.clipboard.writeText(brief);
			setHandoffNotice(sessionId, { key: 'chatHandoffCopied' });
		} catch {
			saveManual();
		}
	}
	return {
		current, savedMode, select, remember,
		continueInWork(sourceId) {
			if (!handoffRequests.has(sourceId))
				handoffRequests.set(sourceId, handoff(sourceId).finally(() => handoffRequests.delete(sourceId)));
			return handoffRequests.get(sourceId);
		},
		subscribeHandoff(listener) {
			handoffListeners.add(listener);
			return () => handoffListeners.delete(listener);
		},
		handoffNotice: id => handoffNotices.get(id),
		dismissHandoff: id => setHandoffNotice(id, null),
	};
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
	const handoffNotice = useSyncExternalStore(modes.subscribeHandoff, () => modes.handoffNotice(sessionId));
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
		const card = dock.current?.closest('[class*="_composerHero"]')?.querySelector('[data-composer-card]');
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
			draftNotice && jsxs('div', {
				className: 'pp-draft-notice',
				children: [
					jsxs('small', { role: 'status', children: [t('modeDraftKept'), draftNotice.copy ? ' ' + t(draftNotice.copy) : ''] }),
					jsx('button', { className: 'pp-pill', type: 'button', onClick: () => void copyExample(draftNotice), children: t('modeCopyExample') }),
					draftNotice.copy === 'modeExampleCopyFailed' && jsx('small', { style: { userSelect: 'text' }, children: t(draftNotice.key) }),
				],
			}),
			handoffNotice && jsxs('div', {
				className: 'pp-draft-notice',
				children: [
					jsx('small', { role: 'status', children: t(handoffNotice.key) }),
					jsx('button', { className: 'pp-pill', type: 'button', onClick: () => modes.dismissHandoff(sessionId), children: t('close') }),
					handoffNotice.brief && jsx('small', { style: { whiteSpace: 'pre-wrap', userSelect: 'text' }, children: handoffNotice.brief }),
				],
			}),
			error && jsx('small', { role: 'alert', style: ui.error, children: t(error) }),
		],
	});
}

// Dot uses the native SessionInput and native queue; no second message inbox.
// @client-section 9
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
	const cancelButton = useRef(null);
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
	useEffect(() => { if (confirm) cancelButton.current?.focus(); }, [confirm]);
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
	if (!failed) return jsx('p', { role: 'status', children: t('dotOpening') });
	return jsxs('div', {
		children: [
			jsx('p', { role: 'alert', children: t(failed) }),
			jsx('button', {
				type: 'button',
				className: 'pp-pill',
				disabled: creating,
				onClick: () => {
					setFailed('');
					setConfirm(false);
					setCreateError('');
					setAttempt((value) => value + 1);
				},
				children: t('dotRetry'),
			}),
			failed === 'dotArchive' && (confirm ? jsxs('div', { children: [
				jsx('p', { children: t('dotStartFreshDetails') }),
				jsx('button', { type: 'button', className: 'pp-pill', disabled: creating,
					onClick: () => void recreate(), children: t('dotStartFreshConfirm') }),
				jsx('button', { type: 'button', className: 'pp-pill', ref: cancelButton, disabled: creating,
					onClick: () => { setConfirm(false); setCreateError(''); }, children: t('cancel') }),
				createError && jsx('p', { role: 'alert', children: t(createError) }),
			] }) : jsx('button', { type: 'button', className: 'pp-pill',
				onClick: () => setConfirm(true), children: t('dotStartFresh') })),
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
	task.status === 'dropped' ? 'dropped' : task.verified
		? 'passed'
		: task.status === 'changes_requested'
			? task.status
			: task.status === 'completed'
				? 'unverified'
				: 'pending';

// @client-end
