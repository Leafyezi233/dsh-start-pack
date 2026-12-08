import { READONLY_PRESETS } from './guardrails.js';

export function extractTaskId(args) {
	const { description, prompt } = args ?? {};
	const tag = /\[pp-task:([\w.-]{1,80})\]/g;
	const ids = new Set(Array.from(String(description ?? '').matchAll(tag), (match) => match[1]));
	if (!ids.size) {
		for (const match of String(prompt ?? '')
			.trimStart()
			.split(/[\r\n]/u, 1)[0]
			.matchAll(tag)) {
			ids.add(match[1]);
		}
	}
	if (ids.size > 1) throw new Error('ambiguous [pp-task:<id>] tag');
	return ids.values().next().value;
}

export function profilesFor(preset) {
	return [
		READONLY_PRESETS.has(preset) ? 'readonly-strict' : 'interactive-standard',
		...(['pp-batch', 'pp-swarm-auto'].includes(preset) ? ['unattended-batch'] : []),
		...(['pp-self-audit', 'pp-swarm-full', 'pp-swarm-auto', 'pp-dot'].includes(preset)
			? ['self-audit-verified']
			: []),
	];
}

export function buildSwarmTopology(snapshot = {}) {
	const tasks = Array.isArray(snapshot.tasks) ? snapshot.tasks : [];
	const leases = Array.isArray(snapshot.leases) ? snapshot.leases : [];
	const leaseByTask = new Map(leases.map((lease) => [lease.taskId, lease]));
	const nodes = tasks.map((task) => {
		const lease = leaseByTask.get(task.id);
		return {
			id: task.id,
			role: task.role ?? 'worker',
			status: task.status ?? 'pending',
			deps: Array.isArray(task.deps) ? [...task.deps] : [],
			writeScopes: Array.isArray(lease?.writeScopes)
				? [...lease.writeScopes]
				: Array.isArray(task.writeScopes)
					? [...task.writeScopes]
					: [],
			activeLease: Boolean(lease),
			verified: task.verification?.status === 'passed' || task.status === 'verified',
		};
	});
	const edges = [];
	for (const node of nodes) {
		for (const dep of node.deps) edges.push({ from: dep, to: node.id });
	}
	const summary = {
		total: nodes.length,
		running: nodes.filter((n) => ['running', 'assigned', 'in_progress'].includes(n.status)).length,
		completed: nodes.filter((n) => ['completed', 'verified', 'done'].includes(n.status)).length,
		failed: nodes.filter((n) => ['failed', 'blocked', 'changes_requested'].includes(n.status)).length,
		activeLeases: leases.length,
		verified: nodes.filter((n) => n.verified).length,
	};
	return { nodes, edges, activeLeases: leases.map((l) => ({ taskId: l.taskId, writeScopes: [...(l.writeScopes ?? [])] })), summary };
}
