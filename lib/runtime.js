import { nativeModelConfig } from './swarm-models.js';
import { probeSearch } from './search-probe.js';
import { createPolicyAudit } from './audit.js';
import { DEFAULT_SWARM, PRESET_QUOTAS, createSwarmRuntime, isAssignableTaskStatus, overlaps } from './swarm-runtime.js';
import {
	createVerificationTracker,
	checkGuard,
	isShellTool,
	isWriteTool,
	isReadonlyTool,
	isReadOnlyProgram,
	isGoalCompletion,
	toolPaths,
	READONLY_PRESETS,
	CHAT_TOOLS,
	unverifiedRevision,
} from './guardrails.js';
import { currentGit, defaultStore, redactText, saveCheckpoint, sessionRecall } from './cross-session.js';
import { createSubagentOps } from './subagent-ops.js';
import { valueOf, createWatermarkMonitor, contextWatermark } from './compaction-gate.js';
import { enabled } from './feature-gate.js';
import { effectivePreset } from './sandbox-pin.js';
import { isAbsolute } from 'node:path';
import { readOnlyShell, runScopedVerification, shellCommand, verificationCommand } from './shell-checks.js';
import { createObservation, pressureTokens, sessionEvents, isMainAgent } from './host-observation.js';
import { readSwarmJournal, writeSwarmJournal } from './swarm-projection.js';
import { readDurableSwarm, writeDurableSwarm } from './swarm-durable.js';
import { collectCheckpointEvidence, compactToolEvent } from './checkpoint-evidence.js';
import {
	listPresetToolsForAgent,
	updateLiveToolMask,
	clearLiveToolMask,
	liveDeniedTools,
} from './live-features.js';
import { hasLegacySubagentBackgroundMode } from './host-compat.js';
const SCOPED = new Set(Object.keys(PRESET_QUOTAS));
const ROLES = {
	subagent_explore: 'scout',
	subagent_scout: 'scout',
	subagent_coder: 'coder',
	subagent_worker: 'coder',
	subagent_verifier: 'verifier',
	subagent_fork: 'fork',
};
function extractTaskId(args) {
	const { description, prompt } = args ?? {};
	const tag = /\[pp-task:([\w.-]{1,80})\]/g;
	const ids = new Set(Array.from(String(description ?? '').matchAll(tag), (match) => match[1]));
	if (!ids.size)
		for (const match of String(prompt ?? '')
			.trimStart()
			.split(/[\r\n]/u, 1)[0]
			.matchAll(tag))
			ids.add(match[1]);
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
export function createRuntime(ctx, config, { idleMs, selectNative, dot } = {}) {
	const audit = createPolicyAudit(() => valueOf(config.auditRingSize, 200)),
		verification = createVerificationTracker(),
		children = new Map(),
		active = new Map(),
		evidence = new Map(),
		pinned = new Map(),
		scopedChildren = new Set(),
		checkpointJobs = new Map(),
		capabilities = new Map(),
		verifierReceipts = new Map(),
		unsettledDisposals = new Map(),
		pendingSpawns = new Set(),
		stopAttempts = new Map(),
		journalState = new Map(),
		restoreBlocked = new Set(),
		settledChildren = new Set();
	const legacySubagentBackground = hasLegacySubagentBackgroundMode(ctx);
	const programs = new Map();
	let closing = false;
	const hasWriterLease = (id) => swarm.snapshotFor(id).leases.some((lease) => lease.writeScopes.length > 0);
	function beginProgram(agent) {
		const id = agent?.session?.id;
		if (!id || agent.session.header?.parentSession) return;
		if (hasWriterLease(id)) throw new Error('finish the writer leases before running a program; use native tools');
		if (!SCOPED.has(effectivePreset(agent))) return;
		programs.set(id, (programs.get(id) ?? 0) + 1);
		return () => {
			const count = programs.get(id) ?? 0;
			if (count > 1) programs.set(id, count - 1);
			else programs.delete(id);
		};
	}
	function presetSelected(agent, readonly) {
		const id = agent.session.id;
		if (effectivePreset(agent)?.startsWith('pp-')) active.set(id, agent);
		else if (!hasWriterLease(id)) active.delete(id);
		if (readonly) pinned.set(id, { approvalNever: false });
		else pinned.delete(id);
	}
	let compactionState = () => 'pending',
		nativeAudit = () => [];
	const feature = (key) => enabled(config.features, key),
		swarmEnabled = () => enabled(config.swarm, 'enabled');
	const swarm = createSwarmRuntime({
		quotaFor: (preset) => {
			const p = PRESET_QUOTAS[preset] ?? { scout: DEFAULT_SWARM.maxScoutConcurrency, coder: 3, verifier: 2 };
			return {
				scout: Math.min(p.scout, valueOf(config.swarm?.maxScoutConcurrency, 6)),
				coder: Math.min(p.coder, valueOf(config.swarm?.maxCoderConcurrency, 3)),
				verifier: Math.min(p.verifier, valueOf(config.swarm?.maxVerifierConcurrency, 2)),
			};
		},
		maxDepth: () => valueOf(config.swarm?.maxDelegationDepth, 2),
		onChange: (id, state) => {
			const agent = agentOf(id);
			if (writeSwarmJournal(agent, state)) {
				journalState.set(id, 'native-log');
				return;
			}
			try {
				if (agent && isMainAgent(agent)) {
					writeDurableSwarm(store(), agent, state);
					journalState.set(id, 'external-journal');
					return;
				}
			} catch {
				/* report degradation */
			}
			journalState.set(id, 'memory-only');
			audit.record(id, 'swarm_persistence');
		},
		canRecoverLease: (id, lease) => {
			if (!lease.agentId) return !lease.inFlight;
			return settledChildren.has(lease.agentId) && !agentOf(lease.agentId);
		},
	});
	const store = () => valueOf(config.checkpointDirectory, '') || defaultStore();
	const agentOf = (id) => active.get(id) ?? ctx.get('agents')?.get?.(id);
	const persistCheckpoint = async (agent) => {
		if (!feature('crossSession') || !agent?.session?.header?.cwd) throw new Error('checkpoint unavailable');
		const { id, header } = agent.session;
		if (!isMainAgent(agent)) return null;
		const git = await currentGit(header.cwd),
			tracked = verification.snapshot(id),
			detail = collectCheckpointEvidence(agent, git, tracked, swarm.snapshotFor(id));
		let goal;
		try {
			goal = agent.ctx.get('goals')?.get?.(agent);
		} catch {
			/* host without Goal service */
		}
		return saveCheckpoint(store(), header.cwd, {
			sessionId: id,
			preset: effectivePreset(agent),
			gitBranch: git.branch,
			gitHead: git.head,
			...detail,
			title: header.title ?? detail.title,
			goal: typeof goal?.objective === 'string' ? goal.objective : (header.goal ?? detail.goal),
			verifiedCommands: tracked.verifiedCommands,
		});
	};
	const checkpoint = (agent) => {
		const id = agent?.session?.id;
		if (!id || closing) return Promise.reject(new Error('checkpoint unavailable'));
		const existing = checkpointJobs.get(id);
		if (existing) return existing;
		const job = persistCheckpoint(agent).finally(() => {
			if (checkpointJobs.get(id) === job) checkpointJobs.delete(id);
		});
		checkpointJobs.set(id, job);
		return job;
	};
	const watermark = createWatermarkMonitor(config.compaction, (id) => checkpoint(agentOf(id)));
	const observation = createObservation({
		lookup: agentOf,
		watermark,
		checkpoint,
		audit,
		features: feature,
		checkpointOnCompaction: () => valueOf(config.compaction?.autoCheckpointOnCompact, true),
		idleMs,
	});
	const saveSafely = (agent) => {
		if (feature('crossSession') && agent?.session?.header?.cwd) void checkpoint(agent).catch(() => {});
	};
	// Evidence-only projection of native child Inbox occurrences. This is not
	// a delivery queue and never stores the instruction body or resends it.
	function workerInputReceipts(agent, parent, saved) {
		if (!agent?.session) return saved ?? { delivered: 0, committed: 0, pending: 0, unconfirmed: 0, rows: [] };
		const rows = new Map();
		const isInput = message => typeof message?.id === 'string' && message.source?.kind === 'agent-message' && message.source.senderSessionId === parent;
		const put = (message, state) => {
			if (!isInput(message)) return;
			const previous = rows.get(message.id);
			if (previous !== 'committed' || state === 'committed') rows.set(message.id, state);
		};
		for (const row of saved?.rows ?? []) if (typeof row.id === 'string') rows.set(row.id, row.state === 'committed' ? 'committed' : 'accepted');
		const events = sessionEvents(agent.session);
		// Committed user messages are the durable evidence of entering the
		// model-visible history. Neither that nor Inbox admission proves that
		// a model read or obeyed an instruction.
		for (const event of events) {
			if (event.type === 'agent/inbox/spliced') for (const message of event.data?.inserted ?? []) put(message, 'accepted');
			if (event.type === 'user/message') put(event.data, 'committed');
		}
		for (const message of [...(agent.inbox?.nextTurn ?? []), ...(agent.inbox?.nextStep ?? [])]) put(message, 'pending');
		const values = [...rows].map(([id, state]) => ({ id, state }));
		const committed = values.filter(row => row.state === 'committed').length, pending = values.filter(row => row.state === 'pending').length;
		return { delivered: values.length, committed, pending, unconfirmed: values.length - committed - pending,
			rows: values.slice(-128), truncated: values.length > 128 };
	}
	const childRows = (parent, includeEnded = true) =>
		[...children.values()]
			.filter((c) => c.parent === parent && (includeEnded || ['running', 'idle', 'cancelling'].includes(c.status)))
			.map((c) => ({ ...c, elapsedMs: (c.finished ?? Date.now()) - c.started,
				...(dot?.boundId() === parent && { inputReceipts: workerInputReceipts(agentOf(c.id), parent, c.inputReceipts) }) }));
	const subagentOps = createSubagentOps({
		list: async (parent) => childRows(parent),
		inspect: async (parent, id, tail) => {
			const a = agentOf(id),
				c = children.get(id);
			if (c?.parent !== parent) throw new Error('not a child');
			return {
				id,
				role: c.role,
				...(c.modelRoute && { modelRoute: c.modelRoute }),
				status: c.status,
				events: (a
					? sessionEvents(a.session)
							.filter((e) => ['tool/call', 'tool/result'].includes(e.type))
							.map(compactToolEvent)
					: (c.recentEvents ?? [])
				).slice(-tail),
				audit: audit.forSession(id, tail),
				modifiedFiles: verification.snapshot(id).dirtyFiles,
				summary: c.summary,
			};
		},
		cancel: async (parent, id) => {
			const a = agentOf(id),
				p = agentOf(parent),
				native = ctx.get('subagents'),
				c = children.get(id);
			if (c?.parent !== parent || !p) throw new Error('not a child');
			const old = c.status;
			c.status = 'cancelling';
			try {
				if (typeof native?.drainContinuableChildren === 'function') {
					await native.drainContinuableChildren(p, [id]);
					if (!agentOf(id)) {
						if (!settledChildren.has(id)) ended(id, 'cancelled');
					} else if (old !== 'idle' && typeof a?.cancel === 'function') await a.cancel({ kind: 'user' });
					else if (old === 'idle') {
						c.status = old;
						return { status: 'unsupported', leaseRetained: true };
					}
					return { status: 'cancellation-requested', leaseRetained: Boolean(swarm.member(id)) };
				}
				if (old === 'idle') {
					c.status = old;
					return { status: 'unsupported', leaseRetained: true, reason: 'native idle-child disposal unavailable' };
				}
				if (typeof a?.cancel === 'function') await a.cancel({ kind: 'user' });
				else if (typeof native?.interrupt === 'function')
					await native.interrupt(id, { kind: 'ancestor', agent: p });
				else {
					c.status = old;
					return { status: 'unsupported', leaseRetained: true };
				}
				return { status: 'cancellation-requested' };
			} catch (error) {
				if (c.status === 'cancelling') c.status = old;
				throw error;
			}
		},
		send: async (parent, id, message) => {
			const p = agentOf(parent),
				c = children.get(id);
			if (
				c?.parent !== parent ||
				!['running', 'idle'].includes(c.status) ||
				typeof ctx.get('subagents')?.sendMessage !== 'function'
			)
				throw new Error('native messaging unavailable');
			await ctx
				.get('subagents')
				.sendMessage(p, id, [{ type: 'text', text: message }], { signal: AbortSignal.timeout(10000) });
		},
	});

	function scopeFor(agent) {
		const h = agent?.session?.header ?? {};
		return Boolean(
			h.parentSession &&
				(scopedChildren.has(agent.session.id) ||
					SCOPED.has(effectivePreset(agent)) ||
					SCOPED.has(effectivePreset(agentOf(h.parentSession))) ||
					!agentOf(h.parentSession) ||
					swarm.member(agent.session.id)),
		);
	}
	function spawnInfo(exec) {
		const role = ROLES[exec.name],
			agent = exec.agent,
			parent = agent?.session?.id,
			preset = effectivePreset(agent);
		if (!role || !parent) return null;
		if (['coder', 'fork'].includes(role) && programs.has(parent))
			throw new Error('finish the current run_code call, then spawn writers using native tools');
		if (!preset?.startsWith('pp-')) return exec.name === 'subagent_explore' ? { parent, role } : null;
		if ((agent.session.header?.delegationDepth ?? 0) >= valueOf(config.swarm?.maxDelegationDepth, 2))
			throw new Error('maximum delegation depth');
		if (scopeFor(agent)) throw new Error('scoped child may not delegate another writer or bypass its lease');
		if (!SCOPED.has(preset)) {
			const quota =
				role === 'scout'
					? valueOf(config.swarm?.maxScoutConcurrency, 6)
					: role === 'verifier'
						? valueOf(config.swarm?.maxVerifierConcurrency, 2)
						: valueOf(config.swarm?.maxCoderConcurrency, 3);
			const peers = [...children.values()].filter(
				(c) => c.parent === parent && c.role === role && ['running', 'idle', 'cancelling'].includes(c.status),
			);
			if (peers.length + [...pendingSpawns].filter((p) => p.parent === parent && p.role === role).length >= quota)
				throw new Error(
					'role concurrency quota reached; idle: ' +
						peers
							.filter((c) => c.status === 'idle')
							.map((c) => c.id)
							.join(', '),
				);
			return {
				parent,
				role,
				tool: exec.name,
				...(role === 'verifier' && preset === 'pp-self-audit'
					? { verifyRevision: verification.revision(parent) }
					: {}),
			};
		}
		if (!swarmEnabled()) throw new Error('swarm disabled');
		const tagId = extractTaskId(exec.arguments);
		const { tasks, leases } = swarm.snapshotFor(parent);
		const ready = leases.filter((l) => l.role === role && !l.agentId && !l.inFlight && !l.orphaned);
		const assignable = tasks.filter(t => t.role === role && isAssignableTaskStatus(t.status) &&
			!leases.some(l => l.taskId === t.id) &&
			t.dependsOn.every(dep => tasks.find(x => x.id === dep)?.status === 'completed'));
		const depth = agent.session.header?.delegationDepth ?? 0;
		function assignOnSpawn(taskId) {
			const assignment = { taskId, depth, preset };
			swarm.checkAssign(parent, assignment);
			return { parent, role, taskId, assignment };
		}
		if (tagId) {
			if (ready.some(l => l.taskId === tagId)) return { parent, role, taskId: tagId };
			if (leases.some(l => l.taskId === tagId && l.role === role))
				throw new Error(`lease unavailable for ${role}: [${tagId}]`);
			if (!tasks.some(t => t.id === tagId && t.role === role)) throw new Error(`unknown ${role} task: [${tagId}]`);
			return assignOnSpawn(tagId);
		}
		if (ready.length === 1 && assignable.length === 0) return { parent, role, taskId: ready[0].taskId };
		if (!ready.length && assignable.length === 1 && !leases.some(l => l.role === role && l.inFlight))
			return assignOnSpawn(assignable[0].id);
		if (ready.length)
			throw new Error(`unbound lease ready for ${role}: [${ready.map(l => l.taskId).join(', ')}]; include [pp-task:<id>]`);
		const pending = tasks.filter(t => t.role === role && t.status === 'pending');
		throw new Error(`assign a pending ${role} task first: [${pending.map(t => t.id).join(', ')}]`);
	}
	function reserveSpawn(exec) {
		const info = spawnInfo(exec);
		if (!info) return null;
		if (info.taskId) {
			if (info.assignment) swarm.assign(info.parent, info.assignment);
			return { ...swarm.claim(info.parent, info.taskId, info.role), tool: exec.name };
		}
		pendingSpawns.add(info);
		return info;
	}
	function abandonSpawn(reservation) {
		if (reservation?.claim) swarm.abandon(reservation);
		else pendingSpawns.delete(reservation);
	}
	function created(agent, invocation, { readonly = false, approvalNever = false } = {}) {
		const s = agent.session,
			h = s.header ?? {};
		if (!(effectivePreset(agent)?.startsWith('pp-') || invocation || h.sidecarOf || s.id.startsWith('sidechat:')))
			return;
		if (readonly) pinned.set(s.id, { approvalNever });
		active.set(s.id, agent);
		if (isMainAgent(agent) && SCOPED.has(effectivePreset(agent)) && swarmEnabled()) {
			try {
				const native = readSwarmJournal(agent),
					fallback = readDurableSwarm(store(), agent),
					journal = (fallback?.sequence ?? -1) > (native?.sequence ?? -1) ? fallback : (native ?? fallback);
				if (journal && swarm.restore(s.id, h.cwd, journal))
					journalState.set(s.id, journal === native ? 'native-log-restored' : 'external-journal-restored');
			} catch {
				restoreBlocked.add(s.id);
				audit.record(s.id, 'swarm_persistence');
			}
		}
		if (profilesFor(effectivePreset(agent)).includes('self-audit-verified')) {
			for (const e of sessionEvents(s)) {
				if (e.type === 'tool/call') {
					const row = compactToolEvent(e);
					if (isWriteTool(row.tool) || isShellTool(row.tool))
						verification.modified(s.id, row.paths.length ? row.paths : ['<historical changes>']);
				}
			}
		}
		observation.observe(agent);
		if (!h.parentSession || s.id.startsWith('sidechat:')) return;
		pendingSpawns.delete(invocation);
		settledChildren.delete(s.id);
		const role =
			invocation?.parent === h.parentSession
				? invocation.role
				: READONLY_PRESETS.has(effectivePreset(agent))
					? 'scout'
					: 'coder';
		if (invocation?.leaseId && invocation.parent === h.parentSession) {
			swarm.bind(h.parentSession, invocation.leaseId, s.id, invocation.claim);
			scopedChildren.add(s.id);
		} else if (SCOPED.has(effectivePreset(agentOf(h.parentSession)))) scopedChildren.add(s.id);
		if (invocation?.verifyRevision !== undefined && role === 'verifier')
			verifierReceipts.set(s.id, {
				parent: h.parentSession,
				revision: invocation.verifyRevision,
				passed: false,
			});
		children.set(s.id, {
			id: s.id,
			parent: h.parentSession,
			role,
			...(invocation?.parent === h.parentSession && invocation.routeReceipt && { modelRoute: invocation.routeReceipt }),
			status: 'running',
			sandbox: agent.ctx.get('sandboxPolicy')?.resolve?.({ session: s })?.mode,
			started: Date.now(),
			steps: 0,
		});
	}
	function ended(id, status) {
		const c = children.get(id);
		settledChildren.add(id);
		if (settledChildren.size > 2000) settledChildren.delete(settledChildren.values().next().value);
		if (c) {
			c.status = status;
			c.finished = Date.now();
			c.modifiedFiles = verification.snapshot(id).dirtyFiles.length;
			c.auditEvents = audit.forSession(id, 200).length;
			c.summary = {
				modifiedFiles: c.modifiedFiles,
				auditEvents: c.auditEvents,
				elapsedMs: c.finished - c.started,
			};
		}
		const receipt = verifierReceipts.get(id);
		if (status === 'completed' && receipt?.passed)
			verification.verified(receipt.parent, {
				command: 'independent verifier ' + id,
				reviewNote: '',
				ok: true,
				revision: receipt.revision,
			});
		verifierReceipts.delete(id);
		const timer = unsettledDisposals.get(id);
		if (timer) clearTimeout(timer);
		unsettledDisposals.delete(id);
		swarm.end(id, status);
		if (children.size > 500)
			for (const [child, row] of children) {
				if (children.size <= 500) break;
				if (['completed', 'failed', 'cancelled'].includes(row.status) && !agentOf(child)) {
					children.delete(child);
					verification.dispose(child);
				}
			}
	}
	function disposed(agent) {
		const id = agent.session.id;
		if (!active.has(id)) return;
		saveSafely(agent);
		const child = children.get(id);
		if (child && dot?.boundId() === child.parent) child.inputReceipts = workerInputReceipts(agent, child.parent, child.inputReceipts);
		active.delete(id);
		if (swarm.member(id) || ['running', 'idle', 'cancelling'].includes(children.get(id)?.status)) {
			// The native end notification may follow handle disposal. Preserve a
			// short-lived receipt; the fallback releases a genuinely disposed child.
			const timer = setTimeout(() => {
				if (unsettledDisposals.get(id) === timer) ended(id, 'cancelled');
			}, 1000);
			timer.unref?.();
			unsettledDisposals.set(id, timer);
		}
		scopedChildren.delete(id);
		clearLiveToolMask(agent);
		stopAttempts.delete(id);
		observation.remove(id);
		watermark.remove(id);
		audit.dispose(id);
		pinned.delete(id);
		for (const [key, item] of evidence) if (item.id === id) evidence.delete(key);
	}
	function event(session, event) {
		if (!active.has(session.id)) return;
		observation.event(session, event);
		const c = children.get(session.id);
		if (c && ['tool/call', 'tool/result'].includes(event.type)) {
			const row = compactToolEvent(event);
			c.recentEvents = [...(c.recentEvents ?? []), row].slice(-20);
			if (event.type === 'tool/result') c.steps++;
			c.recentAction = row.tool || event.type;
		}
		if (event.type === 'turn/start') {
			stopAttempts.delete(session.id);
			if (c) {
				c.status = 'running';
				delete c.finished;
				swarm.idle(session.id, false);
			}
		}
		if (c && event.type === 'turn/end' && c.status === 'running') {
			c.status = 'idle';
			swarm.idle(session.id, true);
		}
	}
	function guard(exec, preset = effectivePreset(exec.agent)) {
		const agent = exec.agent,
			id = agent?.session?.id;
		if (!id) return;
		if (preset === 'pp-chat' && !CHAT_TOOLS.has(exec.name)) return 'readonly-guard: tool unavailable in pp-chat';
		if (preset === 'pp-dot' && !agent.session.header?.parentSession && !dot?.owns(agent))
			return 'powerpack: open the bound session from the Dot entry';
		if (preset === 'pp-dot' && dot?.owns(agent)) {
			if (ROLES[exec.name] && (exec.arguments?.run_in_background === false || (legacySubagentBackground && exec.arguments?.run_in_background !== true)))
				return 'powerpack: Dot delegation must run in the background (pass run_in_background: true on rc.2)';
			if (exec.name === 'subagent_ops' && exec.arguments?.action === 'wait')
				return 'powerpack: Dot must release the conversation and await native child notifications asynchronously';
			if (exec.name === 'swarm_board' && exec.arguments?.action === 'verify')
				return 'powerpack: delegate verification to a background verifier';
			if (isWriteTool(exec.name) || isShellTool(exec.name))
				return 'powerpack: Dot coordinates work; delegate workspace writes and shell execution to a scoped worker';
		}
		if (exec.name === 'dot_memory' && (preset !== 'pp-dot' || !dot?.owns(agent)))
			return 'powerpack: Dot memory belongs to the bound Dot session';
		const child = children.get(id);
		const recipient = exec.arguments?.agent_id ?? exec.arguments?.agentId ?? exec.arguments?.to;
		if (child && dot?.boundId() === child.parent && exec.name === 'send_message' && recipient === child.parent) {
			const text = exec.arguments?.message ?? exec.arguments?.text ?? exec.arguments?.content;
			if (typeof text !== 'string' || text.length > 1800 || !/^\s*\[(?:question|result|exception|问题|结论|异常)\]\s*\S/i.test(text))
				return 'powerpack: to Dot send only a concise [question], [result] or [exception] (<=1800 chars); ordinary progress stays on your task';
		}
		const pin = pinned.get(id),
			profiles = profilesFor(preset);
		if (
			id.startsWith('sidechat:') &&
			!['run_code', 'read', 'read_image', 'glob', 'grep', 'skill'].includes(exec.name)
		)
			return 'powerpack: SideChat exposes only local read operations';
		if (pin) {
			if (!profiles.includes('readonly-strict')) profiles.push('readonly-strict');
			const mode = agent.ctx.get('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode;
			if (
				mode !== 'read-only' ||
				(pin?.approvalNever && agent.ctx.get('approval')?.effectivePolicy?.(agent.session) !== 'never')
			)
				return 'powerpack: native read-only policy is no longer pinned';
		}
		const requiresScope =
			scopeFor(agent) && (valueOf(config.swarm?.enforceWriteScopes, true) || !!swarm.member(id));
		const reject = (message, kind = 'scope_conflict') => {
			audit.record(id, kind, exec.name, exec.callId);
			return 'powerpack: ' + message;
		};
		if (
			restoreBlocked.has(id) &&
			(isWriteTool(exec.name) ||
				isShellTool(exec.name) ||
				ROLES[exec.name] ||
				['run_code', 'swarm_board'].includes(exec.name))
		)
			return reject(
				'persisted swarm state could not be safely restored; use a new clean session',
				'swarm_persistence',
			);
		if (
			liveDeniedTools({
				features: config.features,
				swarm: config.swarm,
				preset,
				boardChild: !!swarm.member(id),
			}).includes(exec.name)
		)
			return reject('feature disabled');
		if (['web_search', 'web_fetch'].includes(exec.name) && !feature('webTools')) return reject('webTools disabled');
		if (exec.name === 'exit_plan_mode' && !feature('planning')) return reject('planning disabled');
		if (exec.name === 'todo_write' && !feature('todo')) return reject('todo disabled');
		if ((exec.name === 'swarm_board' || exec.name === 'subagent_ops') && SCOPED.has(preset) && !swarmEnabled())
			return reject('swarm disabled');
		if (
			(scopeFor(agent) ||
				(['pp-self-audit', 'pp-dot'].includes(preset) &&
					valueOf(config.guardrails?.selfAuditMode, 'strict') === 'strict')) &&
			exec.name === 'run_code' &&
			(!isReadOnlyProgram(agent) || exec.arguments?.sandbox_permissions !== undefined)
		)
			return reject('write tracking requires native file tools or read-only program transport');
		if ((requiresScope || SCOPED.has(preset)) && exec.arguments?.sandbox_permissions !== undefined)
			return reject('swarm scope forbids escalation');
		if (requiresScope && ['send_message', 'subagent_ops'].includes(exec.name) && !swarm.member(id))
			return reject('child is no longer bound to its task');
		if (requiresScope && isWriteTool(exec.name)) {
			const path = toolPaths(exec.arguments, exec.name).find((p) => !isAbsolute(p));
			if (path !== undefined)
				return reject(
					`scoped write requires absolute path (got: ${path}; cwd: ${agent.session.header?.cwd ?? 'unknown'})`,
				);
		}
		if (ROLES[exec.name]) {
			try {
				spawnInfo(exec);
			} catch (e) {
				return 'powerpack: ' + e.message;
			}
		}
		if (requiresScope && !swarm.member(id) && isWriteTool(exec.name)) return 'powerpack: no active child lease';
		const main = !agent.session.header?.parentSession;
		if (
			main &&
			(isGoalCompletion(exec.name, exec.arguments) ||
				(exec.name === 'swarm_board' && exec.arguments?.action === 'finalize')) &&
			valueOf(config.guardrails?.selfAuditMode, 'strict') === 'strict'
		) {
			const issue = completionIssue(agent);
			if (issue) return reject(issue, 'audit_gate');
		}
		if (main && (SCOPED.has(preset) || hasWriterLease(id))) {
			const writerLeases = swarm.snapshotFor(id).leases.filter((l) => l.writeScopes.length);
			if (writerLeases.length && exec.name === 'run_code')
				return reject('finish the writer leases before running a program; use native tools');
			if (
				writerLeases.length &&
				isShellTool(exec.name) &&
				(!readOnlyShell(shellCommand(exec.arguments)) ||
					!agent.ctx.get('shell')?.sandboxMode ||
					agent.ctx.get('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode !== 'read-only')
			)
				return reject('parent shell cannot prove non-overlap with active child leases');
			if (
				writerLeases.length &&
				!isWriteTool(exec.name) &&
				!isShellTool(exec.name) &&
				!isReadonlyTool(exec.name) &&
				!ROLES[exec.name] &&
				![
					'run_code',
					'goal_complete',
					'update_goal',
					'get_goal',
					'create_goal',
					'todo_write',
					'interrupt_agent',
					'dot_memory',
				].includes(exec.name)
			)
				return reject('tool cannot prove non-overlap with active child leases');
			if (writerLeases.length && isWriteTool(exec.name)) {
				if (toolPaths(exec.arguments, exec.name).some((p) => !isAbsolute(p)))
					return 'powerpack: parent writes require absolute paths while child leases are active';
				const check = (p) => !writerLeases.some((l) => l.writeScopes.some((s) => overlaps(s, p)));
				const result = checkGuard(exec, {
					profiles,
					config: config.guardrails,
					audit,
					verification,
					requiresScope: true,
					scopeCheck: check,
				});
				if (result) return result;
			}
		}
		return checkGuard(exec, {
			profiles,
			config: config.guardrails,
			audit,
			verification,
			requiresScope,
			scopeCheck: (path) => swarm.canWrite(id, path),
			lease: requiresScope ? swarm.leaseFor(id) : undefined,
		});
	}
	function markWrite(id, paths) {
		verification.modified(id, paths);
		swarm.recordWrite(id, paths);
	}
	function beforeTool(exec) {
		const id = exec.agent?.session?.id;
		if (!id || !active.has(id)) return;
		if (isWriteTool(exec.name)) {
			const paths = toolPaths(exec.arguments, exec.name);
			markWrite(id, paths.length ? paths : ['<unresolved native write>']);
			return;
		}
		if (!isShellTool(exec.name)) return;
		const command = shellCommand(exec.arguments);
		if (readOnlyShell(command)) return;
		if (verificationCommand(command) && exec.callId != null) {
			const key = JSON.stringify([id, exec.callId]);
			evidence.set(key, { id, command: redactText(command, 160), revision: verification.revision(id) });
		} else {
			markWrite(id, ['<shell changes>']);
		}
	}
	function toolResult(exec, result) {
		const id = exec.agent?.session?.id;
		const key = JSON.stringify([id, exec.callId]);
		const item = evidence.get(key);
		if (!item) return;
		evidence.delete(key);
		verification.verified(id, { ...item, ok: !result.error && result.value?.exitCode === 0 });
	}
	function completionIssue(agent) {
		const id = agent?.session?.id,
			preset = effectivePreset(agent);
		if (!id || !profilesFor(preset).includes('self-audit-verified')) return null;
		const state = swarm.snapshotFor(id);
		if (restoreBlocked.has(id)) return 'persisted swarm state unavailable';
		if (
			!verification.ready(id) ||
			state.leases.length ||
			state.tasks.some((t) => t.status !== 'dropped' && (t.status !== 'completed' || (t.writeScopes.length && !t.verified)))
		) {
			const review = verification.reviewNote(id);
			return unverifiedRevision(verification, id, state) + (review ? ' — review: ' + review : '');
		}
		return null;
	}
	async function turnStopping({ agent, turn, signal } = {}, createUserMessage) {
		const id = agent?.session?.id;
		if (!id || signal?.aborted || !isMainAgent(agent)) return;
		// A conversational reply is not task finalization. Keep the explicit
		// completion gate in guard() and completionIssue(), but never steer Dot
		// into a new synchronous step just because its background work is pending.
		if (dot?.owns(agent)) { stopAttempts.delete(id); return; }
		const mode = valueOf(config.guardrails?.selfAuditMode, 'strict'),
			issue = completionIssue(agent);
		if (!issue || mode === 'off') {
			stopAttempts.delete(id);
			return;
		}
		audit.record(id, 'audit_gate', 'turn_stopping');
		if (mode === 'warn') return;
		const previous = stopAttempts.get(id),
			attempts = previous?.turn === turn ? previous.attempts : 0;
		stopAttempts.set(id, { turn, attempts: attempts + 1, blocked: true, issue });
		if (typeof agent.steer !== 'function' || typeof createUserMessage !== 'function') {
			capabilities.set('finalAuditGate', false);
			return;
		}
		if (attempts >= 3) return;
		const text = 'Powerpack verification gate: ' + issue;
		await agent.steer(
			createUserMessage({
				content: [{ type: 'text', text }],
				source: { kind: 'powerpack-audit', form: 'notice', summary: text },
			}),
		);
	}
	function liveFeatures(agent) {
		const preset = effectivePreset(agent);
		if (!preset?.startsWith('pp-') || agent.session.id.startsWith('sidechat:')) return;
		const result = updateLiveToolMask(agent, {
			features: config.features,
			swarm: config.swarm,
			preset,
			boardChild: swarm.member(agent.session.id) != null,
		});
		capabilities.set('liveToolMask', result.available);
		return result;
	}
	async function board(agent, args, signal) {
		if (!swarmEnabled() && !verifierReceipts.has(agent.session.id)) throw new Error('swarm disabled');
		const id = agent.session.id,
			member = swarm.member(id),
			parent = member?.parent ?? id,
			preset = effectivePreset(agent);
		if (restoreBlocked.has(parent)) throw new Error('persisted swarm state unavailable');
		const receipt = verifierReceipts.get(id);
		const verifyOptions = { useTempDir: args.useTempDir === true };
		if (
			(member?.role === 'verifier' || receipt) &&
			agent.ctx.get('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode !== 'read-only'
		)
			throw new Error('Verifier must remain read-only');
		if (receipt && !member) {
			if (args.action === 'verify') return runScopedVerification(agent, args.command, signal, verifyOptions);
			if (
				args.action !== 'report' ||
				args.taskId !== 'parent-verification' ||
				!['passed', 'changes_requested'].includes(args.result)
			)
				throw new Error('Verifier must report parent-verification or run verify');
			receipt.passed = args.result === 'passed';
			const note = redactText(args.notes, 200).trim();
			if (!receipt.passed)
				verification.verified(receipt.parent, {
					command: note ? 'independent-verifier: ' + note : 'independent verifier ' + id,
					reviewNote: note,
					ok: false,
					revision: receipt.revision,
				});
			return { recorded: true, revision: receipt.revision };
		}
		if (!member && !SCOPED.has(preset)) throw new Error('swarm board unavailable for this preset');
		const rootOnly = () => {
			if (member) throw new Error('parent-only board action');
		};
		switch (args.action) {
			case 'plan': {
				rootOnly();
				if (Array.isArray(args.tasks) && args.tasks.some((task) => ['coder', 'fork'].includes(task?.role)))
					await selectNative?.(agent);
				return swarm.plan(parent, agent.session.header.cwd, args.tasks);
			}
			case 'assign': {
				rootOnly();
				const task = swarm.snapshotFor(parent).tasks.find((task) => task.id === args.taskId);
				if (task?.writeScopes.length) await selectNative?.(agent);
				return swarm.assign(parent, {
					taskId: args.taskId,
					depth: agent.session.header.delegationDepth ?? 0,
					preset,
				});
			}
			case 'drop':
				rootOnly();
				if (agent.session.header?.parentSession) throw new Error('parent-only board action');
				return swarm.drop(parent, args);
			case 'report':
				return swarm.report(parent, id, args);
			case 'verify': {
				if (member?.role === 'verifier') return runScopedVerification(agent, args.command, signal, verifyOptions);
				if (!member || !['coder', 'fork'].includes(member.role))
					throw new Error('verification requires an active writer lease');
				const revision = verification.revision(id);
				const result = await runScopedVerification(agent, args.command, signal, verifyOptions);
				if (swarm.member(id)?.taskId !== member.taskId) throw new Error('verification lease ended');
				verification.verified(id, { command: redactText(args.command, 160), ok: result.ok, revision });
				return result;
			}
			case 'status':
				return swarm.snapshotFor(parent);
			case 'artifact_put':
				return swarm.artifactPut(parent, id, args.key, args.value);
			case 'artifact_get':
				return swarm.artifactGet(parent, id, args.key);
			case 'release':
				rootOnly();
				return swarm.release(parent, args.taskId);
			case 'finalize':
				rootOnly();
				{
					const denial = guard({ name: 'swarm_board', agent, arguments: args }, preset);
					if (denial) throw new Error(denial);
				}
				const finalized = swarm.finalize(parent, {
					strict:
						profilesFor(preset).includes('self-audit-verified') &&
						valueOf(config.guardrails?.selfAuditMode, 'strict') === 'strict',
				});
				return finalized;
			default:
				throw new Error('unknown board action');
		}
	}
	return {
		audit,
		verification,
		swarm,
		watermark,
		completionIssue,
		turnStopping,
		liveFeatures,
		childRows,
		setNativeAuditReader: (fn) => {
			nativeAudit = fn;
		},
		auditFor: (id, n = 10) =>
			[...nativeAudit(id, n), ...audit.forSession(id, n)].sort((a, b) => b.timestamp - a.timestamp).slice(0, n),
		setCompaction: (fn) => {
			compactionState = fn;
		},
		get store() {
			return store();
		},
		checkpoint,
		created,
		disposed,
		ended,
		event,
		guard,
		modelConfig: (native, fields) => nativeModelConfig(native, config.swarm, fields),
		beforeTool,
		toolResult,
		reserveSpawn,
		abandonSpawn,
		board,
		observation,
		agentOf,
		feature,
		hasTelemetry: () => [...active.values()].some((a) => isMainAgent(a) && pressureTokens(a) !== null),
		mainAgents: () => [...active.values()].filter(isMainAgent),
		readonlyPin: (id) => pinned.get(id),
		isScoped: scopeFor,
		hasWriterLease,
		beginProgram,
		presetSelected,
		isManaged: (id) => active.has(id) || scopedChildren.has(id) || pinned.has(id),
		isBoardChild: (agent) =>
			Boolean(
				agent?.session?.header?.parentSession &&
					(verifierReceipts.has(agent.session.id) ||
						(effectivePreset(agent) === 'pp-review' &&
							effectivePreset(agentOf(agent.session.header.parentSession)) === 'pp-self-audit') ||
						(swarmEnabled() &&
							(swarm.member(agent.session.id) ||
								SCOPED.has(effectivePreset(agentOf(agent.session.header.parentSession)))))),
			),
		setCapability: (name, value) => capabilities.set(name, value),
		capability: (name) => capabilities.get(name) === true,
		dispose: async () => {
			closing = true;
			for (const agent of active.values()) clearLiveToolMask(agent);
			observation.dispose();
			for (const timer of unsettledDisposals.values()) clearTimeout(timer);
			unsettledDisposals.clear();
			await Promise.allSettled([...checkpointJobs.values()]);
		},
		dotMemory: dot?.tool,
		subagentOps: (agent, args, signal) => subagentOps(agent.session.id, args, signal),
		recall: (agent, args) => {
			if (!feature('crossSession')) throw new Error('crossSession disabled');
			return sessionRecall(store(), agent.session.header.cwd, args);
		},
		statusFor(agent) {
			return {
				preset: effectivePreset(agent),
				search: probeSearch(ctx, config.features),
				compaction: compactionState(),
				activeSubagents: [...children.values()].filter(
					(c) => c.parent === agent.session.id && ['running', 'idle', 'cancelling'].includes(c.status),
				).length,
				context:
					observation.observe(agent) ??
					watermark.get(agent.session.id) ??
					contextWatermark(null, config.compaction),
				swarm: swarm.snapshotFor(agent.session.id),
				swarmPersistence: restoreBlocked.has(agent.session.id)
					? 'restore-blocked'
					: (journalState.get(agent.session.id) ?? 'not-started'),
				subagents: childRows(agent.session.id, false).slice(0, 30),
				verification: {
					...verification.snapshot(agent.session.id),
					completionIssue: completionIssue(agent),
					stopBlocked: stopAttempts.get(agent.session.id)?.blocked ?? false,
				},
				billionTools: listPresetToolsForAgent(agent).filter((n) =>
					['acp_status', 'compress', 'decompress', 'search_context'].includes(n),
				),
				missingBillionTools: ['acp_status', 'compress', 'decompress', 'search_context'].filter(
					(n) => !listPresetToolsForAgent(agent).includes(n),
				),
				capabilities: { broadcast: typeof ctx.get('subagents')?.sendMessage === 'function' },
			};
		},
	};
}
