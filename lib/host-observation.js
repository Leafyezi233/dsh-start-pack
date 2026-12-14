// Only consume native, documented observations. Missing projection data stays unknown.
export function sessionEvents(session) {
	if (typeof session?.snapshotEvents === 'function') {
		try {
			const events = session.snapshotEvents();
			if (Array.isArray(events)) return events;
		} catch {
			/* optional host snapshot */
		}
	}
	return Array.isArray(session?.events) ? session.events : [];
}
export function pressureTokens(agent) {
	const session = agent?.session;
	if (!session) return null;
	const get = (key) => agent.ctx?.get?.(key);
	try {
		const meter = get('tokenMeter');
		const value =
			typeof meter?.contextPressure === 'function'
				? meter.contextPressure(session)?.pressureTokens
				: get('sessionProjections')?.stateOf?.(session, 'contextPressure')?.pressureTokens;
		return Number.isSafeInteger(value) && value >= 0 ? value : null;
	} catch {
		return null;
	}
}
export function modelRouteOf(agent) {
	if (!agent?.session) return null;
	const get = (key) => agent.ctx?.get?.(key);
	const current = agent.model?.current?.();
	let projected;
	try {
		if (!current && !agent.session.readEvents) projected = get('sessionProjections')?.stateOf?.(agent.session, 'modelSelection');
	} catch {
		// Some hosts do not register the Web model-selection projection.
	}
	const valid = (route) =>
		typeof route?.provider === 'string' && route.provider && typeof route?.model === 'string' && route.model;
	const selected =
		[
			current,
			projected?.pending,
			projected?.lastUsed,
			agent.session.requestHeader?.()?.config,
			agent.options,
		].find(valid) ?? get('agentDefaultModel')?.currentSelection?.();
	return valid(selected) ? { provider: selected.provider, model: selected.model } : null;
}
export function isMainAgent(agent) {
	const session = agent?.session;
	return Boolean(
		session?.id &&
			!session.header?.parentSession &&
			!session.header?.sidecarOf &&
			!session.id.startsWith('sidechat:') &&
			session.header?.origin !== 'side',
	);
}
export function createObservation({
	lookup,
	watermark,
	checkpoint,
	audit,
	features,
	checkpointOnCompaction = () => true,
	idleMs = 5 * 60 * 1000,
	timer = setTimeout,
	clear = clearTimeout,
}) {
	const idle = new Map(),
		permissions = new Map(),
		pending = new Set();
	const stopIdle = (id) => {
		if (idle.has(id)) clear(idle.get(id));
		idle.delete(id);
	};
	const enabled = (key) => features(key) === true;
	function schedule(id) {
		stopIdle(id);
		if (!enabled('crossSession')) return;
		const token = timer(() => {
			idle.delete(id);
			const agent = lookup(id);
			if (isMainAgent(agent) && enabled('crossSession')) void checkpoint(agent).catch(() => {});
		}, idleMs);
		token?.unref?.();
		idle.set(id, token);
	}
	function observe(agent) {
		if (!isMainAgent(agent)) return null;
		const used = pressureTokens(agent);
		return watermark.observe(agent.session.id, used);
	}
	function event(session, event) {
		const agent = lookup(session.id);
		if (!isMainAgent(agent)) return;
		if (event.type === 'turn/start') stopIdle(session.id);
		if (event.type === 'turn/end') schedule(session.id);
		if (['assistant/message', 'assistant/attempt', 'turn/end'].includes(event.type)) observe(agent);
		if (
			['compaction/start', 'session/compacted'].includes(event.type) &&
			enabled('crossSession') &&
			checkpointOnCompaction()
		)
			void checkpoint(agent).catch(() => {});
		// Compare at the next native assembly; never re-enter prompt assembly.
		if (['sandbox/mode', 'approval/policy', 'permission/preset'].includes(event.type)) pending.add(session.id);
	}
	async function beforeTool(exec) {
		if (
			exec.name === 'compress' &&
			isMainAgent(exec.agent) &&
			enabled('crossSession') &&
			checkpointOnCompaction()
		) {
			await checkpoint(exec.agent).catch(() => {});
		}
	}
	function observePrompt(agent, text) {
		if (!enabled('promptDriftMonitor') || typeof text !== 'string' || !agent?.session) return null;
		const { id } = agent.session;
		try {
			const mode = agent.ctx?.get?.('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode;
			const approval = agent.ctx?.get?.('approval')?.effectivePolicy?.(agent.session);
			const key = JSON.stringify([mode, approval]);
			const changed = pending.has(id) || (permissions.has(id) && permissions.get(id) !== key);
			permissions.set(id, key);
			pending.delete(id);
			return audit.observePrompt(id, text, changed);
		} catch {
			return null;
		}
	}
	function remove(id) {
		stopIdle(id);
		pending.delete(id);
		permissions.delete(id);
	}
	function dispose() {
		for (const id of [...idle.keys()]) stopIdle(id);
		pending.clear();
		permissions.clear();
	}
	return { event, beforeTool, observe, observePrompt, remove, dispose };
}
