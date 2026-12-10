import { setTimeout as delay } from 'node:timers/promises';
import { redactText } from './cross-session.js';
const ended = new Set(['completed', 'failed', 'cancelled', 'idle']);
// The adapter must enumerate only native descendants owned by this session.
export function createSubagentOps(adapter, { clock = Date.now } = {}) {
	const list = async (parent, includeEnded = false) => {
		const rows = await adapter.list(parent);
		return rows
			.filter((x) => includeEnded || !ended.has(x.status) || x.status === 'idle')
			.map((x) => ({
				id: x.id,
				role: x.role,
				...(x.modelRoute && { modelRoute: x.modelRoute }),
				status: x.status,
				sandbox: x.sandbox,
				steps: x.steps ?? 0,
				elapsedMs: x.elapsedMs ?? null,
				recentAction: redactText(x.recentAction, 180),
				...(x.summary ? { summary: x.summary } : {}),
			}));
	};
	async function owned(parent, id) {
		const row = (await adapter.list(parent)).find((x) => x.id === id);
		if (!row) throw new Error('unknown or unowned subagent');
		return row;
	}
	return async function ops(parent, args, signal) {
		const { action, agentId } = args;
		if (action === 'list') return list(parent, args.includeEnded === true);
		if (action === 'inspect') {
			await owned(parent, agentId);
			if (typeof adapter.inspect !== 'function') return { available: false };
			return adapter.inspect(parent, agentId, Math.max(1, Math.min(50, args.tail ?? 10)));
		}
		if (action === 'wait') {
			const ids = [...new Set(args.agentIds ?? [])];
			if (!ids.length || ids.length > 50) throw new Error('invalid agentIds');
			for (const id of ids) await owned(parent, id);
			const deadline = clock() + Math.max(0, Math.min(300000, args.timeoutMs ?? 120000));
			while (true) {
				signal?.throwIfAborted();
				const rows = await list(parent, true),
					done = ids.filter((id) => rows.some((x) => x.id === id && ended.has(x.status))),
					pending = ids.filter((id) => !done.includes(id));
				if (!pending.length || (args.mode === 'any' && done.length) || clock() >= deadline)
					return {
						done,
						pending,
						timedOut: pending.length > 0 && clock() >= deadline,
						results: rows.filter((row) => done.includes(row.id)),
					};
				await delay(Math.min(150, Math.max(0, deadline - clock())), undefined, { signal });
			}
		}
		if (action === 'cancel') {
			const row = await owned(parent, agentId);
			if (ended.has(row.status) && row.status !== 'idle') return { status: row.status };
			if (typeof adapter.cancel !== 'function') return { status: 'unsupported', leaseRetained: true };
			const result = await adapter.cancel(parent, agentId, redactText(args.reason, 160));
			if (result?.status === 'unsupported') return result;
			return { status: 'cancellation-requested', leaseRetained: result?.leaseRetained ?? true };
		}
		if (action === 'broadcast') {
			if (typeof adapter.send !== 'function') return { available: false };
			const ids = [...new Set(args.agentIds ?? [])];
			if (ids.length > 50 || typeof args.message !== 'string' || args.message.length > 8000)
				throw new Error('invalid broadcast');
			for (const id of ids) await owned(parent, id);
			return Promise.all(
				ids.map(async (id) => {
					try {
						await adapter.send(parent, id, args.message);
						return { id, ok: true };
					} catch {
						return { id, ok: false };
					}
				}),
			);
		}
		throw new Error('unknown subagent action');
	};
}
