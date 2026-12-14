import { registerProjection } from './host-compat.js';
import { createHash } from 'node:crypto';
import { redactText } from './cross-session.js';
export const POLICY_AUDIT_TYPES = Object.freeze([
	'protected_path',
	'destructive_cmd',
	'scope_conflict',
	'audit_gate',
	'prompt_drift',
	'swarm_persistence',
	'image_offload_switch',
	'image_offload_recovery',
]);
export function promptHash(prompt) {
	if (typeof prompt !== 'string') throw new TypeError('rendered prompt required');
	return createHash('sha256').update(prompt).digest('hex');
}
export function createPolicyAudit(limit = () => 200) {
	const events = [],
		hashes = new Map(),
		seen = new Set();
	const trim = () => {
		const n = Math.max(1, Math.min(1000, Number(limit()) || 200));
		while (events.length > n) seen.delete(events.shift().key);
	};
	function record(sessionId, type, tool, callId, imageOffload) {
		if (!POLICY_AUDIT_TYPES.includes(type)) return;
		const key = callId == null ? undefined : JSON.stringify([sessionId, callId, type]);
		if (key !== undefined && seen.has(key)) return;
		if (key !== undefined) seen.add(key);
		const route = (value) => ({ provider: redactText(value.provider, 120), model: redactText(value.model, 160) });
		events.push({
			key,
			sessionId,
			type,
			timestamp: Date.now(),
			...(typeof tool === 'string' && /^[a-z_]{1,64}$/i.test(tool) ? { tool } : {}),
			...(imageOffload && {
				offloaded: imageOffload.offloaded,
				kept: imageOffload.kept,
				...(imageOffload.fromRoute && {
					fromRoute: route(imageOffload.fromRoute),
					toRoute: route(imageOffload.toRoute),
				}),
			}),
		});
		trim();
	}
	return {
		record,
		observePrompt(sessionId, prompt, permissionChanged = false) {
			const hash = promptHash(prompt),
				previous = hashes.get(sessionId);
			hashes.set(sessionId, hash);
			if (permissionChanged && previous && previous !== hash) record(sessionId, 'prompt_drift');
			return { hash, drift: Boolean(permissionChanged && previous && previous !== hash) };
		},
		dispose: (id) => hashes.delete(id),
		latestImageOffload(id) {
			trim();
			const event = events.findLast(
				(row) => row.sessionId === id && ['image_offload_switch', 'image_offload_recovery'].includes(row.type),
			);
			if (!event) return null;
			const { type, timestamp, offloaded, kept } = event;
			return { type, timestamp, offloaded, kept };
		},
		forSession(id, limit = 10) {
			trim();
			return events
				.filter((e) => e.sessionId === id)
				.slice(-limit)
				.reverse()
				.map(({ sessionId, key, ...event }) => ({ ...event }));
		},
		snapshot() {
			trim();
			const counts = Object.fromEntries(POLICY_AUDIT_TYPES.map((type) => [type, 0]));
			for (const e of events) counts[e.type]++;
			return {
				counts,
				recent: events
					.slice()
					.reverse()
					.map(({ sessionId, key, ...e }) => ({ ...e })),
			};
		},
	};
}

export const EXPLORE_PERSONA =
	'You are a Powerpack read-only exploration agent. Gather evidence and report findings.';
const AUDIT_TYPES = ['denied', 'unavailable', 'cancelled', 'sandbox_corrupted', 'fs_guard'];
const SHELL_TOOLS = new Set(['bash', 'pwsh', 'bash_persistent', 'pwsh_persistent']);
function toolAuditType(code, sandbox, message, value, tool) {
	if (code === 'FS_NOT_OBSERVED' || code === 'FS_STALE_VERSION') return 'fs_guard';
	if (
		sandbox?.runnerFailed === true ||
		(SHELL_TOOLS.has(tool) && value?.exitCode === 127 && /^windows-acl-run:/m.test(value.stderr?.text ?? '')) ||
		(code === 'SANDBOX_UNAVAILABLE' && message?.includes('Runner failure:'))
	)
		return 'sandbox_corrupted';
	if (sandbox?.denied === true || code === 'FS_SANDBOX_DENIED') return 'denied';
	if (code === 'SANDBOX_UNAVAILABLE') return 'unavailable';
}
function auditType(event) {
	const { type, data } = event;
	if (type === 'approval/decided') {
		if (data?.outcome === 'rejected') return 'denied';
		if (data?.outcome === 'unavailable' || data?.outcome === 'cancelled') return data.outcome;
	}
	if (type === 'tool/result') return toolAuditType(data?.error?.code, data?.meta?.sandbox, data?.error?.reason);
}
const emptyCounts = () => Object.fromEntries(AUDIT_TYPES.map((type) => [type, 0]));
export function installAudit(ctx, z, limit, runtime) {
	const countSchema = z.object(Object.fromEntries(AUDIT_TYPES.map((type) => [type, z.natural().required()])));
	const projectionSchema = z.object({
		counts: countSchema.required(),
		explore: z.boolean().required(),
		inherited: z.natural().required(),
	});
	const events = [],
		keys = new Set();
	const trim = () => {
		while (events.length > limit()) keys.delete(events.shift().key);
	};
	const record = (type, sessionId, timestamp, id, tool) => {
		if (!type) return;
		const key = JSON.stringify([sessionId, id, type]);
		if (id != null && keys.has(key)) return;
		events.push({ key, type, timestamp, ...(tool && { tool }) });
		keys.add(key);
		trim();
	};
	const readAudit = registerProjection(ctx, {
		key: 'powerpackAudit',
		stateVersion: 1,
		stateSchema: { parse: projectionSchema },
		init: (_header, inherited) => ({ counts: emptyCounts(), explore: false, inherited }),
		apply(state, event) {
			if (event.seq < state.inherited) return state;
			if (event.type === 'subagent/descriptor')
				return { ...state, explore: event.data?.persona === EXPLORE_PERSONA };
			const type = auditType(event);
			return type ? { ...state, counts: { ...state.counts, [type]: state.counts[type] + 1 } } : state;
		},
	});
	ctx.on('session/event', (session, event) => {
		const type = auditType(event),
			id = event.type === 'tool/result' ? event.data?.message?.toolCallId : `event:${event.seq}`;
		record(type, session.id, event.time, id);
		runtime?.event(session, event);
	});
	ctx.on('tools/result', (exec, result) => {
		const type = toolAuditType(
			result.error?.info?.code,
			result.value?.sandbox ?? result.meta?.sandbox,
			result.error?.message,
			result.value,
			exec.name,
		);
		record(type, exec.agent?.session.id, Date.now(), exec.callId, exec.name);
		runtime?.toolResult(exec, result);
	});
	runtime?.setNativeAuditReader?.((id, n) => {
		trim();
		return events
			.filter((e) => JSON.parse(e.key)[0] === id)
			.slice(-n)
			.reverse()
			.map(({ key, ...e }) => ({ ...e }));
	});
	const snapshot = () => {
		trim();
		const counts = emptyCounts();
		const recent = events
			.map(({ key, ...event }) => {
				counts[event.type]++;
				return event;
			})
			.reverse();
		return { counts, recent };
	};
	snapshot.isExplore = session => readAudit(session)?.explore === true;
	return snapshot;
}
