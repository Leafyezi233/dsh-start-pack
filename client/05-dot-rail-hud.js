// @client-section 8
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
		const column = doc.querySelector(`[data-conversation-session="${id}"] [data-chat-flow]`);
		const chat = transcript.getSnapshot();
		if (!column || !chat) { waiting.remove(); reset(); return; }
		const flow = column.querySelector(':scope > [data-slot="conversation.chat.flow"]') ?? column;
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
	const host = doc.querySelector(`[data-conversation-session="${id}"]`);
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
// @client-section 10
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

// @client-section 12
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
		const getChat = () => doc.querySelector(`[data-conversation-content][data-conversation-session="${id}"]`);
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
			const chatTab = header?.querySelector('[data-conversation-tabs] button[role="tab"]');
			if (chatTab?.getAttribute('aria-selected') === 'false' && !chatTab.getClientRects().length)
				chatTab.click();
			const native = dotNativeContext(ctx, dot, id);
			const transcript = native?.conversation?.target?.('chat')?.getSnapshot();
			setCompact(Boolean(transcript?.order.some(key => ['user', 'steering', 'assistant-step'].includes(transcript.nodes.get(key)?.kind))
				|| chat.querySelector('[data-chat-flow-kind="user"], [data-chat-flow-kind="assistant-step"]')));
			const next = native?.binding.session;
			if (next !== session) {
				off?.(); session = next; off = session?.subscribe?.(onChange);
			}
			const rows = [...chat.querySelectorAll('[data-chat-flow-kind="turn-process"] button[data-turn-process]')];
			const row = rows.reduce((best, el) => !best || Number(el.dataset.turnProcess) >= Number(best.dataset.turnProcess) ? el : best, null);
			const turn = Number(row?.getAttribute('data-turn-process') ?? -1);
			const running = Boolean(session?.getSnapshot()?.running || chat.querySelector('[data-chat-running]'));
			if (running) {
				clearTimeout(timer); clearTimeout(reset);
				pending = true; setPose('idle');
				return;
			}
			if (pending && turn > lastTurn) {
				pending = false; clearTimeout(reset);
				if (row?.querySelector('[class$="_durationNumber"]')) {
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
			const legacy = body?.querySelector('[data-composer-stats]');
			const target = legacy ?? body?.querySelector('[data-composer-seat]') ?? body ?? null;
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
			const rows = [...(legacy?.children ?? body?.querySelectorAll('[data-composer-stat]') ?? [])]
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

// @client-end
