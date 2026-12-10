import { randomUUID } from 'node:crypto';
import { canonicalWorkspacePath, sensitivePath } from './guardrails.js';
import { redactText } from './cross-session.js';
export const DEFAULT_SWARM = Object.freeze({
	enabled: true,
	enforceWriteScopes: true,
	scoutModel: '',
	workerModel: '',
	maxScoutConcurrency: 6,
	maxCoderConcurrency: 3,
	maxVerifierConcurrency: 2,
	maxDelegationDepth: 2,
});
export const PRESET_QUOTAS = Object.freeze({
	'pp-dot': { scout: 4, coder: 2, verifier: 2 },
	'pp-swarm-scout': { scout: 6, coder: 0, verifier: 0 },
	'pp-swarm-lite': { scout: 3, coder: 2, verifier: 0 },
	'pp-swarm-full': { scout: 4, coder: 3, verifier: 2 },
	'pp-swarm-auto': { scout: 4, coder: 3, verifier: 2 },
});
const ROLES = new Set(['scout', 'coder', 'verifier', 'fork']);
export const isAssignableTaskStatus = (status) =>
	['pending', 'changes_requested', 'failed', 'cancelled', 'interrupted'].includes(status);
const clone = (x) => structuredClone(x);
const contains = (a, b) => a === b || b.startsWith(a + '/');
export const overlaps = (a, b) => contains(a, b) || contains(b, a);
const protectedManifest = (p) =>
	/(^|\/)(?:package\.json|package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock|Cargo\.toml|poetry\.lock|pyproject\.toml|go\.mod|go\.sum)$/i.test(
		p,
	);
const idOk = (id) => typeof id === 'string' && /^[\w.-]{1,80}$/.test(id);
const writable = (t) => t.role === 'coder' || t.role === 'fork';
function validateDAG(tasks) {
	for (const t of tasks.values())
		for (const dep of t.dependsOn) {
			if (!tasks.has(dep)) throw new Error('unknown task dependency ' + dep);
			if (t.status !== 'dropped' && tasks.get(dep).status === 'dropped') throw new Error('task dependency was dropped: ' + dep);
		}
	const visiting = new Set(),
		done = new Set();
	const visit = (id) => {
		if (visiting.has(id)) throw new Error('cyclic task graph');
		if (done.has(id)) return;
		visiting.add(id);
		for (const d of tasks.get(id).dependsOn) visit(d);
		visiting.delete(id);
		done.add(id);
	};
	for (const id of tasks.keys()) visit(id);
}
export function createSwarmRuntime({
	quotaFor = () => ({ scout: 5, coder: 3, verifier: 2 }),
	maxDepth = () => 2,
	onChange = () => {},
	canRecoverLease = () => false,
} = {}) {
	const boards = new Map(),
		children = new Map();
	const get = (id, cwd) => {
		if (!boards.has(id)) {
			if (!cwd) throw new Error('unknown swarm');
			boards.set(id, { cwd, tasks: new Map(), leases: new Map(), artifacts: new Map() });
		}
		return boards.get(id);
	};
	const scope = (cwd, p) => {
		const result = canonicalWorkspacePath(cwd, p);
		if (!result || sensitivePath(result) || protectedManifest(result))
			throw new Error('protected or broad write scope');
		return result;
	};
	const journal = (parent) => {
		const b = boards.get(parent);
		return b
			? clone({
					version: 1,
					sequence: b.sequence ?? 0,
					tasks: [...b.tasks.values()],
					leases: [...b.leases.values()].map(({ claim, ...l }) => ({ ...l, inFlight: !!claim })),
					artifacts: [...b.artifacts.entries()],
				})
			: null;
	};
	const changed = (parent) => {
		const b = boards.get(parent);
		if (b) b.sequence = (b.sequence ?? 0) + 1;
		onChange(parent, journal(parent));
	};
	function release(board, taskId, status) {
		const lease = board.leases.get(taskId);
		if (!lease) return false;
		if (lease.agentId) children.delete(lease.agentId);
		board.leases.delete(taskId);
		const task = board.tasks.get(taskId);
		if (task && ['running', 'interrupted'].includes(task.status)) task.status = status || 'pending';
		return true;
	}
	function plan(parent, cwd, tasks) {
		const b = get(parent, cwd);
		if (!Array.isArray(tasks) || b.tasks.size + tasks.length > 100) throw new Error('invalid task list');
		const next = new Map(b.tasks);
		for (const t of tasks) {
			if (!idOk(t.id) || !ROLES.has(t.role) || next.has(t.id)) throw new Error('invalid or duplicate task');
			if (
				!Array.isArray(t.writeScopes ?? []) ||
				!Array.isArray(t.dependsOn ?? []) ||
				(t.writeScopes ?? []).length > 20
			)
				throw new Error('invalid task fields');
			const writeScopes = [...new Set((t.writeScopes ?? []).map((p) => scope(b.cwd, p)))];
			if (!writable(t) && writeScopes.length) throw new Error('read-only role cannot receive write scopes');
			if (writable(t) && !writeScopes.length) throw new Error('writer requires write scope');
			next.set(t.id, {
				id: t.id,
				role: t.role,
				description: redactText(t.description ?? t.goal, 300),
				dependsOn: [...new Set(t.dependsOn ?? [])],
				writeScopes,
				status: 'pending',
				modifiedFiles: [],
				verified: false,
				reviewNote: '',
				revision: 0,
			});
		}
		validateDAG(next);
		b.tasks = next;
		changed(parent);
		return snapshotFor(parent);
	}
	function invalidate(b, ids) {
		const affected = new Set(ids);
		let again = true;
		while (again) {
			again = false;
			for (const t of b.tasks.values())
				if (t.dependsOn.some((d) => affected.has(d)) && !affected.has(t.id)) {
					affected.add(t.id);
					again = true;
				}
		}
		for (const id of affected) {
			const t = b.tasks.get(id);
			if (!t) continue;
			t.verified = false;
			if (!ids.includes(id) && t.status === 'completed') t.status = 'changes_requested';
		}
		return affected;
	}
	function assignment(parent, { taskId, depth = 0, preset }) {
		const b = get(parent),
			task = b.tasks.get(taskId);
		if (!task || !isAssignableTaskStatus(task.status) || b.leases.has(taskId))
			throw new Error('task is not assignable');
		if (depth >= maxDepth()) throw new Error('maximum delegation depth');
		if (task.dependsOn.some((id) => b.tasks.get(id).status !== 'completed'))
			throw new Error('dependencies not complete');
		const limits = quotaFor(preset),
			role = task.role === 'fork' ? 'coder' : task.role;
		const active = [...b.leases.values()].filter((l) => (l.role === 'fork' ? 'coder' : l.role) === role);
		if (active.length >= (limits[role] ?? 0))
			throw new Error(
				'role concurrency quota reached; reusable idle agents: ' +
					active
						.filter((l) => l.idle && l.agentId)
						.map((l) => l.agentId)
						.join(', '),
			);
		for (const lease of b.leases.values())
			for (const a of lease.writeScopes)
				for (const c of task.writeScopes) if (overlaps(a, c)) throw new Error('scope_conflict: ' + a + ' and ' + c);
		return { b, task };
	}
	function assign(parent, args) {
		const { taskId } = args;
		const { b, task } = assignment(parent, args);
		const lease = {
			id: randomUUID(),
			taskId,
			role: task.role,
			writeScopes: [...task.writeScopes],
			agentId: null,
			claim: null,
			verifiedTargets:
				task.role === 'verifier'
					? Object.fromEntries(task.dependsOn.map((id) => [id, b.tasks.get(id).revision]))
					: {},
			reports: {},
		};
		b.leases.set(taskId, lease);
		invalidate(b, [taskId]);
		task.status = 'running';
		task.revision++;
		if (task.modifiedFiles.length) task.hasModifiedFiles = true;
		task.modifiedFiles = [];
		task.verifiedCommands = [];
		changed(parent);
		return { ...clone(lease), ...(task.reviewNote ? { previousReviewNote: task.reviewNote } : {}), spawnPrefix: `[pp-task:${taskId}]` };
	}
	function drop(parent, { taskId, notes }) {
		const b = boards.get(parent), task = b?.tasks.get(taskId);
		if (!task) throw new Error('unknown task');
		if (!isAssignableTaskStatus(task.status)) throw new Error('task cannot be dropped in status ' + task.status);
		if (b.leases.has(taskId)) throw new Error('release active or orphaned lease before dropping task');
		if (task.hasUnresolvedWrite)
			throw new Error('cannot drop task with unresolved write evidence; verify or reassign instead');
		if (task.hasModifiedFiles || task.modifiedFiles.length)
			throw new Error('cannot drop task with modified files; verify or reassign instead');
		const dependents = [...b.tasks.values()].filter(t => t.status !== 'dropped' && t.dependsOn.includes(taskId));
		if (dependents.length) throw new Error('drop dependent tasks first: ' + dependents.map(t => t.id).join(', '));
		task.status = 'dropped';
		task.verified = false;
		if (notes !== undefined) task.reviewNote = redactText(notes, 300).trim();
		changed(parent);
		return clone(task);
	}
	function claim(parent, taskId, role) {
		const b = get(parent),
			lease = b.leases.get(taskId);
		if (!lease || lease.orphaned || lease.role !== role || lease.agentId || lease.claim)
			throw new Error('lease unavailable or spawn already in flight');
		lease.claim = randomUUID();
		changed(parent);
		return { parent, role, leaseId: lease.id, claim: lease.claim };
	}
	function abandon(reservation) {
		const b = boards.get(reservation.parent),
			lease = [...(b?.leases.values() ?? [])].find((l) => l.id === reservation.leaseId);
		if (!lease || lease.agentId || lease.claim !== reservation.claim) return false;
		const ok = release(b, lease.taskId, 'failed');
		changed(reservation.parent);
		return ok;
	}
	function bind(parent, leaseId, agentId, claimToken) {
		const b = get(parent),
			lease = [...b.leases.values()].find((l) => l.id === leaseId);
		if (
			!lease ||
			lease.orphaned ||
			lease.agentId ||
			children.has(agentId) ||
			(lease.claim !== null && lease.claim !== claimToken)
		)
			throw new Error('invalid lease binding');
		lease.agentId = agentId;
		lease.claim = null;
		children.set(agentId, { parent, taskId: lease.taskId, role: lease.role });
		changed(parent);
		return clone(lease);
	}
	function leaseFor(id) {
		const child = children.get(id);
		return child && boards.get(child.parent)?.leases.get(child.taskId);
	}
	function canWrite(agentId, p) {
		const l = leaseFor(agentId);
		return Boolean(
			l &&
				!l.orphaned &&
				l.agentId === agentId &&
				!sensitivePath(p) &&
				!protectedManifest(p) &&
				l.writeScopes.some((s) => contains(s, p)),
		);
	}
	function report(parent, actor, { taskId, modifiedFiles = [], verifiedCommands = [], result, notes }) {
		const b = get(parent),
			task = b.tasks.get(taskId);
		if (!task) throw new Error('unknown task');
		const child = children.get(actor),
			own = child?.parent === parent && child.taskId === taskId,
			independent = child?.parent === parent && child.role === 'verifier' && child.taskId !== taskId;
		if (!own && !independent) throw new Error('report requires bound task or independent verifier');
		if (independent) {
			const lease = b.leases.get(child.taskId);
			if (
				!['passed', 'changes_requested'].includes(result) ||
				task.status !== 'completed' ||
				!b.tasks.get(child.taskId)?.dependsOn.includes(taskId) ||
				lease?.verifiedTargets?.[taskId] !== task.revision
			)
				throw new Error('invalid verifier report');
			const note = redactText(notes, 600).trim();
			lease.reports[taskId] = { result, revision: task.revision, notes: note };
			if (result === 'changes_requested') {
				task.verified = false;
				task.status = 'changes_requested';
				task.reviewNote = note;
			}
			changed(parent);
			return { ...clone(task), verificationPending: result === 'passed' };
		}
		const files = modifiedFiles.map((p) => canonicalWorkspacePath(b.cwd, p));
		if (files.some((p) => !canWrite(actor, p))) throw new Error('scope_conflict: reported file not leased');
		task.modifiedFiles = [...new Set([...task.modifiedFiles, ...files])].slice(0, 100);
		task.verifiedCommands = verifiedCommands
			.slice(0, 20)
			.map((c) => ({ cmd: redactText(c?.cmd ?? c?.command, 160), ok: c?.ok === true }));
		changed(parent);
		return clone(task);
	}
	function recordWrite(actor, paths) {
		const c = children.get(actor);
		const parent = c?.parent ?? actor,
			b = boards.get(parent);
		if (!b) return;
		const normalized = [];
		for (const p of paths) {
			try {
				normalized.push(p.startsWith('<') ? '' : canonicalWorkspacePath(b.cwd, p));
			} catch {
				/* unprovable write conservatively invalidates all */ normalized.push('');
			}
		}
		const hasUnresolvedPath = normalized.some((p) => !p);
		const hit = [...b.tasks.values()].filter(
			(t) => t.status !== 'dropped' && writable(t) && t.writeScopes.some((s) => normalized.some((p) => !p || overlaps(s, p))),
		);
		for (const t of hit) {
			t.revision++;
			t.verified = false;
			if (t.status === 'completed') t.status = 'changes_requested';
			if (c?.taskId === t.id) {
				// Unlike the per-attempt file list, this evidence survives reassignment.
				if (hasUnresolvedPath) t.hasUnresolvedWrite = true;
				t.modifiedFiles = [
					...new Set([...t.modifiedFiles, ...normalized.filter((p) => p && canWrite(actor, p))]),
				].slice(0, 100);
			}
		}
		if (hit.length) {
			invalidate(
				b,
				hit.map((t) => t.id),
			);
			changed(parent);
		}
	}
	function end(agentId, status = 'completed') {
		const c = children.get(agentId);
		if (!c) return false;
		const b = get(c.parent),
			t = b.tasks.get(c.taskId),
			lease = b.leases.get(c.taskId);
		const final = ['completed', 'failed', 'cancelled'].includes(status) ? status : 'failed';
		if (c.role === 'verifier' && final === 'completed') {
			for (const [id, receipt] of Object.entries(lease?.reports ?? {})) {
				const target = b.tasks.get(id);
				if (receipt.result === 'passed' && target?.status === 'completed' && target.revision === receipt.revision) {
					target.verified = true;
					target.reviewNote = receipt.notes ?? '';
				}
			}
		}
		t.status = final;
		const ok = release(b, c.taskId);
		changed(c.parent);
		return ok;
	}
	function artifactPut(parent, actor, key, value) {
		const b = get(parent);
		if (actor !== parent && children.get(actor)?.parent !== parent) throw new Error('not a member of swarm');
		if (!idOk(key)) throw new Error('invalid artifact key');
		const json = JSON.stringify(value);
		if (!json || Buffer.byteLength(json) > 16384) throw new Error('artifact exceeds size budget');
		if (!b.artifacts.has(key) && b.artifacts.size >= 32) throw new Error('artifact quota');
		const clean = JSON.parse(JSON.stringify(value, (_k, v) => (typeof v === 'string' ? redactText(v, 12000) : v)));
		const next = new Map(b.artifacts);
		next.set(key, clean);
		if (Buffer.byteLength(JSON.stringify([...next])) > 128 * 1024)
			throw new Error('artifact total exceeds board budget');
		b.artifacts = next;
		changed(parent);
		return { key };
	}
	function artifactGet(parent, actor, key) {
		if (actor !== parent && children.get(actor)?.parent !== parent) throw new Error('not a member of swarm');
		return clone(get(parent).artifacts.get(key) ?? null);
	}
	function snapshotFor(parent) {
		const b = boards.get(parent);
		return b
			? clone({
					tasks: [...b.tasks.values()],
					leases: [...b.leases.values()].map(({ claim, reports, ...lease }) => ({
						...lease,
						inFlight: Boolean(claim) || !!lease.inFlight,
					})),
					artifacts: [...b.artifacts.keys()],
				})
			: { tasks: [], leases: [], artifacts: [] };
	}
	function restore(parent, cwd, state) {
		if (boards.has(parent) || state?.version !== 1) return false;
		if (
			!Array.isArray(state.tasks) ||
			!Array.isArray(state.leases) ||
			!Array.isArray(state.artifacts) ||
			state.tasks.length > 100 ||
			state.leases.length > 100 ||
			state.artifacts.length > 32
		)
			throw new Error('invalid persisted board');
		const b = {
			cwd,
			sequence: Number.isSafeInteger(state.sequence) ? state.sequence : 0,
			tasks: new Map(),
			leases: new Map(),
			artifacts: new Map(),
		};
		for (const raw of state.tasks) {
			if (
				!idOk(raw.id) ||
				!ROLES.has(raw.role) ||
				b.tasks.has(raw.id) ||
				!Array.isArray(raw.writeScopes) ||
				!Array.isArray(raw.dependsOn) ||
				raw.writeScopes.length > 20 ||
				!Number.isSafeInteger(raw.revision) ||
				raw.revision < 0 ||
				!['pending', 'running', 'completed', 'failed', 'cancelled', 'changes_requested', 'interrupted', 'dropped'].includes(
					raw.status,
				) ||
				!Array.isArray(raw.modifiedFiles) ||
				(raw.hasModifiedFiles !== undefined && typeof raw.hasModifiedFiles !== 'boolean') ||
				(raw.hasUnresolvedWrite !== undefined && typeof raw.hasUnresolvedWrite !== 'boolean')
			)
				throw new Error('invalid persisted task');
			const t = { ...clone(raw), reviewNote: redactText(raw.reviewNote, 600), writeScopes: raw.writeScopes.map((p) => scope(cwd, p)), verified: false };
			if (t.status === 'running') t.status = 'interrupted';
			if (t.status === 'completed' && t.writeScopes.length) t.status = 'changes_requested';
			b.tasks.set(t.id, t);
		}
		validateDAG(b.tasks);
		for (const raw of state.leases) {
			const t = b.tasks.get(raw.taskId);
			if (!t || b.leases.has(t.id)) throw new Error('invalid persisted lease');
			b.leases.set(t.id, {
				id: raw.id,
				taskId: t.id,
				role: t.role,
				writeScopes: t.writeScopes,
				agentId: raw.agentId ?? null,
				claim: null,
				orphaned: true,
				inFlight: !!raw.inFlight,
				verifiedTargets: {},
				reports: {},
			});
		}
		for (const [k, v] of state.artifacts) {
			if (!idOk(k)) throw new Error('invalid persisted artifact');
			b.artifacts.set(k, clone(v));
		}
		boards.set(parent, b);
		return true;
	}
	return {
		plan,
		assign,
		checkAssign(parent, args) { assignment(parent, args); },
		drop,
		claim,
		abandon,
		bind,
		canWrite,
		report,
		recordWrite,
		end,
		artifactPut,
		artifactGet,
		snapshotFor,
		journal,
		restore,
		member: (id) => clone(children.get(id) ?? null),
		idle(id, value) {
			const c = children.get(id),
				l = c && boards.get(c.parent)?.leases.get(c.taskId);
			if (l && l.idle !== value) {
				l.idle = value;
				changed(c.parent);
			}
		},
		leaseFor,
		release(parent, taskId) {
			const b = get(parent),
				l = b.leases.get(taskId);
			if (l?.orphaned) {
				if (!canRecoverLease(parent, l)) throw new Error('orphaned lease: native termination not established');
			} else if (l?.agentId || l?.claim)
				throw new Error('active child or spawn must terminate before lease release');
			const ok = release(b, taskId);
			if (ok) changed(parent);
			return ok;
		},
		finalize(parent, { strict = true } = {}) {
			const s = snapshotFor(parent);
			const tasks = s.tasks.filter(t => t.status !== 'dropped');
			if (s.leases.length || tasks.some((t) => t.status !== 'completed')) throw new Error('incomplete swarm');
			if (strict && tasks.some((t) => t.writeScopes.length && !t.verified))
				throw new Error('audit_gate: writer tasks need independent verification');
			return s;
		},
		dispose(parent) {
			const b = boards.get(parent);
			if (b?.leases.size) throw new Error('cannot dispose active swarm');
			boards.delete(parent);
		},
	};
}
