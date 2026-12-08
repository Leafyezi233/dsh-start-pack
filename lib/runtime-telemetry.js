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

function detectCycle(nodeIds, edges) {
	const adj = new Map([...nodeIds].map((id) => [id, []]));
	for (const edge of edges) {
		if (adj.has(edge.from) && adj.has(edge.to)) adj.get(edge.from).push(edge.to);
	}
	const state = new Map();
	function dfs(id) {
		state.set(id, 1);
		for (const next of adj.get(id) ?? []) {
			if (state.get(next) === 1) return true;
			if (!state.has(next) && dfs(next)) return true;
		}
		state.set(id, 2);
		return false;
	}
	for (const id of nodeIds) {
		if (!state.has(id) && dfs(id)) return true;
	}
	return false;
}

export function buildSwarmTopology(snapshot) {
	const safe = snapshot && typeof snapshot === 'object' ? snapshot : {};
	const rawTasks = Array.isArray(safe.tasks) ? safe.tasks.filter((t) => t && typeof t === 'object' && typeof t.id === 'string') : [];
	const rawLeases = Array.isArray(safe.leases) ? safe.leases.filter((l) => l && typeof l === 'object' && typeof l.taskId === 'string') : [];

	const leasesByTask = new Map();
	for (const lease of rawLeases) {
		const scopes = Array.isArray(lease.writeScopes) ? lease.writeScopes.filter((s) => typeof s === 'string') : [];
		const merged = leasesByTask.get(lease.taskId) ?? new Set();
		for (const s of scopes) merged.add(s);
		leasesByTask.set(lease.taskId, merged);
	}

	const seenTaskIds = new Set();
	const nodes = [];
	for (const task of rawTasks) {
		if (seenTaskIds.has(task.id)) continue;
		seenTaskIds.add(task.id);
		const rawDeps = Array.isArray(task.dependsOn) ? task.dependsOn : Array.isArray(task.deps) ? task.deps : [];
		const deps = [...new Set(rawDeps.filter((d) => typeof d === 'string' && d !== task.id))];
		const leaseScopes = leasesByTask.get(task.id);
		const writeScopes = leaseScopes
			? [...leaseScopes]
			: Array.isArray(task.writeScopes)
				? task.writeScopes.filter((s) => typeof s === 'string')
				: [];
		nodes.push({
			id: task.id,
			role: task.role ?? 'worker',
			status: task.status ?? 'pending',
			deps,
			writeScopes,
			activeLease: leasesByTask.has(task.id),
			verified: task.verified === true || task.verification?.status === 'passed' || task.status === 'verified',
		});
	}

	const edges = [];
	const danglingEdges = [];
	for (const node of nodes) {
		for (const dep of node.deps) {
			if (seenTaskIds.has(dep)) edges.push({ from: dep, to: node.id });
			else danglingEdges.push({ from: dep, to: node.id });
		}
	}

	const activeNodes = nodes.filter((n) => n.status !== 'dropped');
	const activeLeases = [...leasesByTask.entries()].map(([taskId, scopes]) => ({ taskId, writeScopes: [...scopes] }));
	const summary = {
		total: activeNodes.length,
		running: activeNodes.filter((n) => ['running', 'assigned', 'in_progress'].includes(n.status)).length,
		completed: activeNodes.filter((n) => ['completed', 'verified', 'done'].includes(n.status)).length,
		failed: activeNodes.filter((n) => ['failed', 'blocked', 'changes_requested', 'interrupted', 'cancelled'].includes(n.status)).length,
		activeLeases: activeLeases.length,
		verified: activeNodes.filter((n) => n.verified).length,
		hasCycle: detectCycle(seenTaskIds, edges),
		danglingEdgeCount: danglingEdges.length,
	};
	return { nodes, edges, danglingEdges, activeLeases, summary };
}
