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
