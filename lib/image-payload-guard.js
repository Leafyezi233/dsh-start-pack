import { registerProjection } from './host-compat.js';
import { DEFAULT_COMPACTION, valueOf } from './compaction-gate.js';
import { enabled } from './feature-gate.js';
import { isMainAgent, modelRouteOf, sessionEvents } from './host-observation.js';

function retainedIndexes(message) {
	const indexes = [];
	let imageIndex = 0;
	const visit = blocks => {
		for (const block of blocks) {
			if (block?.type === 'image') {
				if (block.offloaded !== true) indexes.push(imageIndex);
				imageIndex++;
			} else if (Array.isArray(block?.content)) visit(block.content);
		}
	};
	visit(message?.content ?? []);
	return indexes;
}

// The summary-error waterfall is synchronous. Index just occurrence numbers,
// never file contents or full events. The native surface still chooses order
// and membership (including after compaction), and validates each offload.
export const imageProjection = {
	key: 'powerpackImages',
	stateVersion: 1,
	stateSchema: {
		parse(value) {
			if (!Number.isSafeInteger(value?.user) || !value?.indexes || typeof value.indexes !== 'object' ||
				Array.isArray(value.indexes) || Object.entries(value.indexes).some(([seq, items]) =>
					!/^\d+$/.test(seq) || !Array.isArray(items) || items.some((n, i) =>
						!Number.isSafeInteger(n) || n < 0 || (i && n <= items[i - 1]))))
				throw new Error('Invalid Powerpack image projection');
			return value;
		},
	},
	init: () => ({ user: -1, indexes: {} }),
	apply(state, event) {
		const { type, seq, data } = event;
		if (type === 'image/offload') {
			const indexes = { ...state.indexes };
			for (const target of data.targets) {
				const removed = new Set(target.imageIndexes);
				const left = indexes[target.seq]?.filter(n => !removed.has(n));
				if (left?.length) indexes[target.seq] = left;
				else delete indexes[target.seq];
			}
			return { ...state, indexes };
		}
		if (type !== 'user/message' && type !== 'tool/result') return state;
		const images = retainedIndexes(data?.message ?? data);
		if (!images.length && type !== 'user/message') return state;
		return {
			user: type === 'user/message' ? seq : state.user,
			indexes: images.length ? { ...state.indexes, [seq]: images } : state.indexes,
		};
	},
};

export function collectRetainedImages(session, sourceEventSeqs = session.surface?.nodes ?? [], projection) {
	const events = projection ? null : new Map(sessionEvents(session).map(event => [event.seq, event]));
	const images = [];
	for (const seq of new Set(sourceEventSeqs)) {
		let indexes = projection?.indexes[seq];
		if (events) {
			const event = events.get(seq);
			if (event?.type !== 'user/message' && event?.type !== 'tool/result') continue;
			const message = typeof session.deriveEventMessage === 'function'
				? session.deriveEventMessage(event) : (event.data?.message ?? event.data);
			indexes = retainedIndexes(message);
		}
		for (const imageIndex of indexes ?? []) images.push({ seq, imageIndex });
	}
	return images;
}

function appendOffload(session, images, count) {
	const bySeq = new Map();
	for (const { seq, imageIndex } of images.slice(0, count)) {
		if (!bySeq.has(seq)) bySeq.set(seq, []);
		bySeq.get(seq).push(imageIndex);
	}
	const targets = [...bySeq].map(([seq, imageIndexes]) => ({ seq, imageIndexes }));
	if (!targets.length) return { ok: true, offloaded: 0, remaining: images.length };
	try {
		// DSH validates and commits this projection synchronously.
		session.append('image/offload', { targets });
		return { ok: true, offloaded: Math.min(count, images.length), remaining: Math.max(0, images.length - count) };
	} catch {
		return { ok: false, offloaded: 0 };
	}
}

export function offloadOldestImages(session, sourceEventSeqs, count) {
	try {
		const images = collectRetainedImages(session, sourceEventSeqs);
		return appendOffload(session, images, Math.max(0, Math.floor(count)));
	} catch {
		return { ok: false, offloaded: 0 };
	}
}

export function isPayloadTooLargeFailure(failure) {
	return (
		failure?.code !== 'IMAGE_OFFLOAD_REQUIRED' &&
		(failure?.status === 413 ||
			(typeof failure?.message === 'string' &&
				/\b413\b|payload too large|request body too large|entity too large|request_too_large|body(?:\s+size)?\s+limit|failed to buffer the request body:\s*length limit exceeded|exceeds.*(?:request|body|payload|image).*(?:limit|size)/i.test(
					failure.message,
				)))
	);
}

export function installImagePayloadGuard(ctx, config, audit) {
	const projected = registerProjection(ctx, imageProjection);
	const lastRoute = new WeakMap();
	const recoveries = new WeakMap();
	const active = () => enabled(config.features, 'imagePayloadRecovery');
	const keep = () => {
		const fallback = DEFAULT_COMPACTION.keepRecentImagesOnSwitch;
		const value = valueOf(config.compaction?.keepRecentImagesOnSwitch, fallback);
		return Number.isSafeInteger(value) && value >= 0 && value <= 20 ? value : fallback;
	};
	function recover(session, seqs, failure, signal) {
		if (!signal?.aborted && active() && isMainAgent({ session }) && isPayloadTooLargeFailure(failure)) {
			let retained;
			try {
				const state = projected(session);
				retained = collectRetainedImages(session, seqs, state);
				if (!retained.length) return false;
				const seq = state?.user ?? sessionEvents(session).findLast((event) => event.type === 'user/message')?.seq;
				let budget = recoveries.get(session);
				if (!budget || budget.seq !== seq) {
					budget = { seq, attempts: 0 };
					recoveries.set(session, budget);
				}
				if (budget.attempts >= 5) return false;
				const recent = keep();
				const count =
					recent > 0 && retained.length > recent ? retained.length - recent : Math.ceil(retained.length / 2);
				const result = appendOffload(session, retained, count);
				if (!result.offloaded) return false;
				budget.attempts++;
				audit.record(session.id, 'image_offload_recovery', undefined, undefined, {
					offloaded: result.offloaded,
					kept: result.remaining,
				});
				return true;
			} catch {
				// Recovery cannot replace the original DSH failure.
			}
		}
		return false;
	}
	function persistedLastRoute(agent) {
		try {
			const used = typeof agent.session.requestHeader === 'function'
				? agent.session.requestHeader()?.config
				: agent.ctx?.get?.('sessionProjections')?.stateOf?.(agent.session, 'modelSelection')?.lastUsed;
			return typeof used?.provider === 'string' && used.provider && typeof used?.model === 'string' && used.model
				? { provider: used.provider, model: used.model }
				: undefined;
		} catch {
			return undefined;
		}
	}
	ctx.on('agent/pre-step', async ({ agent, signal }, next) => {
		const decision = await next();
		if (signal?.aborted || decision?.kind !== 'enter' || !isMainAgent(agent)) return decision;
		const { session } = agent;
		const route = modelRouteOf(agent);
		if (!route) return decision;
		const previous = lastRoute.get(session) ?? persistedLastRoute(agent);
		lastRoute.set(session, route);
		const recent = keep();
		if (
			active() &&
			recent > 0 &&
			previous &&
			(previous.provider !== route.provider || previous.model !== route.model)
		) {
			try {
				const images = collectRetainedImages(session, undefined, projected(session));
				const result = appendOffload(session, images, Math.max(0, images.length - recent));
				if (result.offloaded)
					audit.record(session.id, 'image_offload_switch', undefined, undefined, {
						fromRoute: previous,
						toRoute: route,
						offloaded: result.offloaded,
						kept: result.remaining,
					});
			} catch {
				// A missing or stale projection does not block step admission.
			}
		}
		return decision;
	});
	ctx.on('agent/request-error', async ({ agent, failure, signal }, next) =>
		recover(agent?.session, undefined, failure, signal) ? { kind: 'retry' } : next(),
	);
	ctx.on(
		'compaction/summary-error',
		({ session, sourceEventSeqs, error, signal }, next) =>
			recover(session, sourceEventSeqs, error?.failure ?? error, signal) || next(),
	);
}
