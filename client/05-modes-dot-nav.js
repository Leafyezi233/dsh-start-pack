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
