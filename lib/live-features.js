import { enabled } from './feature-gate.js';
const masks = new WeakMap();
export function listPresetToolsForAgent(agent) {
	try {
		const tools = agent?.ctx?.get?.('tools') ?? agent?.ctx?.tools;
		if (typeof tools?.schemas === 'function') return tools.schemas(agent).map((t) => t.name);
		if (typeof tools?.getAll !== 'function') return [];
		const rows = tools.getAll(agent);
		const bindings = rows.some((t) => t.name === 'run_code')
			? (tools.selectRoot?.(agent)?.bindings?.(agent) ?? [])
			: [];
		return [...new Set([...rows, ...bindings].map((t) => t.name))];
	} catch {
		return [];
	}
}
export function liveDeniedTools({ features = {}, swarm = {}, preset, boardChild = false } = {}) {
	const names = [];
	if (!enabled(features, 'crossSession')) names.push('session_recall');
	if (!enabled(features, 'webTools')) names.push('web_search', 'web_fetch');
	if (!enabled(features, 'planning')) names.push('exit_plan_mode', 'enter_plan_mode');
	if (!enabled(features, 'todo')) names.push('todo_write', 'todo_read', 'todo', 'update_todo');
	if (!enabled(swarm, 'enabled') && (preset === 'pp-dot' || preset?.startsWith('pp-swarm-')))
		names.push(
			'swarm_board',
			'subagent_ops',
			'subagent_scout',
			'subagent_coder',
			'subagent_verifier',
			'subagent_fork',
		);
	if (!enabled(swarm, 'enabled') && boardChild && preset === 'pp-review') names.push('swarm_board');
	return [...new Set(names)];
}
export function clearLiveToolMask(agent) {
	const mask = masks.get(agent);
	masks.delete(agent);
	mask?.dispose?.();
}
// Recalculate only at a safe request boundary. Restrictions are additional to
// the preset's own mask. Never re-register or broaden native capabilities.
export function updateLiveToolMask(agent, options) {
	const tools = agent?.ctx?.get?.('tools') ?? agent?.ctx?.tools;
	if (typeof tools?.restrict !== 'function') return { available: false };
	const desired = liveDeniedTools(options),
		key = JSON.stringify(desired);
	const old = masks.get(agent);
	if (old?.key === key) return { available: true, denied: old.names };
	clearLiveToolMask(agent);
	const visible = listPresetToolsForAgent(agent),
		names = desired.filter((n) => visible.includes(n)),
		disposers = [];
	try {
		for (const name of names) {
			const dispose = tools.restrict({ deny: [name] });
			if (typeof dispose !== 'function') throw new Error('native restriction is not disposable');
			disposers.push(dispose);
		}
		masks.set(agent, {
			key,
			names,
			dispose: () => {
				for (const dispose of disposers.reverse()) dispose();
			},
		});
		return { available: true, denied: names };
	} catch {
		for (const dispose of disposers.reverse()) dispose();
		return { available: false };
	}
}
