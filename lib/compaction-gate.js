export const BILI_TOOLS = Object.freeze(['acp_status', 'compress', 'decompress', 'search_context']);
export const DEFAULT_COMPACTION = Object.freeze({
	engine: 'billion-context',
	fallbackToNative: false,
	contextBudgetTokens: 200000,
	warnRatio: 0.75,
	triggerRatio: 0.82,
	autoCheckpointOnCompact: true,
	keepRecentImagesOnSwitch: 2,
});
const BASIC = new Set(['@deepseek-ai/dsh-compaction-basic', '@deepseek-ai/dsh-command-compact']);
export function valueOf(value, fallback) {
	return (typeof value?.get === 'function' ? value.get() : value) ?? fallback;
}
export function readConfig(config = {}, defaults = DEFAULT_COMPACTION) {
	return Object.fromEntries(
		Object.entries(defaults).map(([key, fallback]) => [key, valueOf(config?.[key], fallback)]),
	);
}
export function applyCompactionPolicy(rows, state, config = {}) {
	const allowNative =
		(state === 'absent' || state === 'native') && valueOf(config.fallbackToNative, false) === true;
	if (allowNative) return rows;
	return rows.map((row) =>
		BASIC.has(row?.name)
			? { ...row, disabled: true }
			: row?.group && Array.isArray(row.config)
				? { ...row, config: applyCompactionPolicy(row.config, state, config) }
				: row,
	);
}
export function compactionStatus(state, config = {}) {
	return state === 'active' || state === 'pending'
		? state
		: valueOf(config.fallbackToNative, false)
			? 'native'
			: 'billion-required';
}
export function contextWatermark(used, config = {}) {
	const { contextBudgetTokens, warnRatio, triggerRatio } = readConfig(config);
	const budget = Number.isFinite(contextBudgetTokens) && contextBudgetTokens > 0 ? contextBudgetTokens : 200000;
	const warn = Number.isFinite(warnRatio) && warnRatio > 0 && warnRatio < 1 ? warnRatio : 0.75;
	const trigger =
		Number.isFinite(triggerRatio) && triggerRatio >= warn && triggerRatio <= 1
			? triggerRatio
			: Math.max(warn, 0.82);
	if (!Number.isFinite(used) || used < 0)
		return { used: null, budget, ratio: null, level: 'unknown', warnRatio: warn, triggerRatio: trigger };
	const ratio = used / budget;
	return {
		used,
		budget,
		ratio,
		warnRatio: warn,
		triggerRatio: trigger,
		level: ratio >= trigger ? 'trigger' : ratio >= warn ? 'warning' : 'normal',
	};
}
// One checkpoint per threshold crossing; re-arm only after a genuine reduction.
export function createWatermarkMonitor(config, checkpoint) {
	const states = new Map(),
		pending = new Map();
	return {
		observe(id, used) {
			const current = contextWatermark(used, config),
				before = states.get(id);
			if (current.level !== 'unknown') states.set(id, current);
			if (
				current.level === 'trigger' &&
				before?.level !== 'trigger' &&
				valueOf(config?.autoCheckpointOnCompact, true) &&
				typeof checkpoint === 'function' &&
				!pending.has(id)
			) {
				const job = Promise.resolve()
					.then(() => checkpoint(id))
					.catch(() => {
						if (states.get(id) === current) states.delete(id);
					})
					.finally(() => pending.delete(id));
				pending.set(id, job);
			}
			return current;
		},
		get: (id) => states.get(id),
		remove: (id) => states.delete(id),
		flush: () => Promise.all([...pending.values()]),
	};
}

const VERDICT = '__BILI_DSH_COMPACTION_VERDICT__';
async function waitForEntry(entry, ready, signal) {
	if (!entry || entry.disabled || ready()) return true;
	try {
		if (!entry.fiber && entry._initTask) await entry._initTask;
		while (!signal.aborted && !ready() && entry.fiber?.state !== 2) {
			if (!entry.fiber) return false;
			await new Promise((resolve) => setTimeout(resolve, 25));
		}
		return !signal.aborted || ready();
	} catch {
		return false;
	}
}
export async function resolveCompaction(ctx, timeout = 3000) {
	const entries = [...(ctx.get('loader')?.entries?.() ?? [])],
		native = entries.find((e) => e.options?.name === 'billion-context'),
		gate = entries.find((e) => e.options?.name === 'billion-context/dsh-compaction-gate'),
		profile = ctx.get('profileContext');
	if (native?.disabled || (!native && !profile?.startedBundles?.includes('billion-context'))) return 'absent';
	const active = () => globalThis[VERDICT] === 'active',
		signal = AbortSignal.timeout(timeout);
	const pending = Promise.all([
		waitForEntry(native, active, signal),
		waitForEntry(gate, () => Boolean(ctx.get('biliBasicCompactionPolicy')), signal),
	]);
	const settled = await new Promise((resolve) => {
		const abort = () => resolve(false);
		signal.addEventListener('abort', abort, { once: true });
		pending.then(
			(results) => {
				signal.removeEventListener('abort', abort);
				resolve(results.every(Boolean));
			},
			() => resolve(false),
		);
	});
	return !settled ? 'pending' : active() ? 'active' : 'absent';
}
// Re-check loader entries and the upstream service at request/status boundaries.
// Never use a stale process-global verdict after an explicit unload/disable.
export function currentCompaction(ctx, startup = 'pending') {
	try {
		const entries = [...(ctx.get('loader')?.entries?.() ?? [])],
			native = entries.find((e) => e.options?.name === 'billion-context'),
			gate = entries.find((e) => e.options?.name === 'billion-context/dsh-compaction-gate'),
			profile = ctx.get('profileContext');
		if (native?.disabled || (!native && !profile?.startedBundles?.includes('billion-context'))) return 'absent';
		const verdict = globalThis[VERDICT];
		if (verdict === 'active') return !gate?.disabled && ctx.get('biliBasicCompactionPolicy') ? 'active' : 'pending';
		if (
			(native && !native.fiber) ||
			(!native && profile?.startedBundles?.includes('billion-context')) ||
			(native?.fiber && native.fiber.state !== 2) ||
			(gate?.fiber && gate.fiber.state !== 2)
		)
			return 'pending';
		return 'absent';
	} catch {
		return startup === 'active' ? 'pending' : startup;
	}
}
