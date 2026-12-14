import { createHash, randomUUID } from 'node:crypto';
import { link, mkdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { redactText } from './cross-session.js';
import { effectivePreset } from './sandbox-pin.js';
import { resolveSideChatAccess } from './sidechat-host.js';
import { sessionEvents } from './host-observation.js';
import { incompatibleDotArchiveMessage, isIncompatibleDotArchiveError } from './host-compat.js';

const queues = new Map();
const dotDirectory = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'powerpack', 'dot');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isSessionNotFound(error) {
	return (
		error?.code === 'SESSION_QUERY_SESSION_NOT_FOUND' ||
		error?.code === 'session/not-found' ||
		error?.name === 'ApiSessionNotFound' ||
		error?.constructor?.name === 'ApiSessionNotFound'
	);
}

async function atomicWrite(path, contents, first = false) {
	const temp = `${path}.${randomUUID()}.tmp`;
	try {
		await writeFile(temp, contents, { mode: 0o600, flag: 'wx' });
		if (first) await link(temp, path);
		else await rename(temp, path);
	} finally {
		await rm(temp, { force: true });
	}
}

export function createDotConcierge({ directory = dotDirectory(), inspect, create, prepare }) {
	const dir = resolve(directory),
		stateFile = join(dir, 'state.json'),
		memoryFile = join(dir, 'memory.md');
	async function readBinding(path) {
		let raw;
		try {
			raw = await readFile(path, 'utf8');
		} catch (error) {
			if (error.code === 'ENOENT') return undefined;
			throw error;
		}
		let value;
		try {
			value = JSON.parse(raw);
		} catch {
			throw new Error('Corrupt Dot state');
		}
		if (
			!value ||
			typeof value !== 'object' ||
			typeof value.dotSessionId !== 'string' ||
			!uuid.test(value.dotSessionId) ||
			(value.pending !== undefined && typeof value.pending !== 'boolean')
		)
			throw new Error('Corrupt Dot state');
		return value;
	}
	const replacement = (id) => join(dir, 'replacement-' + id + '.json');
	const reservedReplacement = (id) => join(dir, 'reserved-replacement-' + id + '.json');
	const ready = (id) => join(dir, 'ready-' + id + '.json');
	async function state() {
		let binding = await readBinding(stateFile);
		const seen = new Set();
		while (binding) {
			const id = binding.dotSessionId;
			if (seen.has(id)) throw new Error('Corrupt Dot replacement chain');
			seen.add(id);
			const next = await readBinding(replacement(id));
			// Earlier builds wrote the link before preparation. Treat a legacy pending
			// link as a reservation until its ready receipt exists.
			if (!next || (next.pending && !await readBinding(ready(next.dotSessionId)))) {
				const confirmed = await readBinding(ready(id));
				return confirmed ?? binding;
			}
			binding = next;
		}
	}
	async function save(path, value, first = false) {
		await mkdir(dir, { recursive: true, mode: 0o700 });
		try {
			await atomicWrite(path, JSON.stringify(value) + '\n', first);
			return value;
		} catch (error) {
			if (!first || error.code !== 'EEXIST') throw error;
			const existing = await readBinding(path);
			if (!existing) throw new Error('Dot binding changed during reservation');
			return existing;
		}
	}
	async function confirm(id) {
		const current = await state();
		if (current?.dotSessionId !== id) throw new Error('Dot session changed during creation');
		const binding = { dotSessionId: id };
		await save(ready(id), binding, true);
		// Keep the original binding as the root of a durable replacement chain.
		if ((await readBinding(stateFile))?.dotSessionId === id) await save(stateFile, binding);
	}

	async function exclusive(fn) {
		const previous = queues.get(dir) || Promise.resolve();
		const current = previous.catch(() => {}).then(fn);
		queues.set(dir, current);
		try {
			return await current;
		} finally {
			if (queues.get(dir) === current) queues.delete(dir);
		}
	}
	async function replace(binding, request) {
		const oldId = binding.dotSessionId;
		const linked = await readBinding(replacement(oldId));
		if (linked && !linked.pending) {
			const found = await inspect(linked.dotSessionId);
			if (!found || typeof found.cwd !== 'string' || found.needsPreparation ||
				(await state())?.dotSessionId !== linked.dotSessionId)
				throw new Error('Replacement Dot session could not be verified');
			return { dotSessionId: linked.dotSessionId, cwd: found.cwd };
		}
		const next = linked ?? await save(reservedReplacement(oldId), { dotSessionId: randomUUID(), pending: true }, true);
		const result = await finishOpening(next, await inspect(next.dotSessionId), request, oldId);
		const active = await state();
		if (active?.dotSessionId !== oldId && active?.dotSessionId !== next.dotSessionId)
			throw new Error('Dot session changed during replacement');
		// A ready marker commits an existing legacy pending link, or leaves a
		// detached receipt until the new, first-write-wins link is created.
		await save(ready(next.dotSessionId), { dotSessionId: next.dotSessionId }, true);
		const committed = await save(replacement(oldId), { dotSessionId: next.dotSessionId }, true);
		if (committed.dotSessionId !== next.dotSessionId || (await state())?.dotSessionId !== next.dotSessionId)
			throw new Error('Dot session changed during replacement');
		return result;
	}
	async function finishOpening(binding, found, request, replacing) {
		const id = binding.dotSessionId;
		if (found === null) {
			const current = (await state())?.dotSessionId;
			if (!current || (current !== id && current !== replacing))
				throw new Error('Dot session changed during creation');
			try {
				found = await create(binding.dotSessionId, request);
			} catch (error) {
				// Another process may have created the same reserved native session.
				found = await inspect(binding.dotSessionId);
				if (found === null) throw error;
			}
		}
		if (!found || typeof found.cwd !== 'string') throw new Error('Invalid Dot native session');
		if (binding.pending || found.needsPreparation) await prepare?.(id, found.cwd);
		if (replacing !== undefined) {
			// Inspect again after preparation; a reserved ID is not an active Dot until this succeeds.
			found = await inspect(id);
			if (!found || typeof found.cwd !== 'string' || found.needsPreparation)
				throw new Error('Replacement Dot session could not be verified');
		} else if (binding.pending) await confirm(id);
		return { dotSessionId: id, cwd: found.cwd };
	}
	async function open(request) {
		let binding = await state();
		if (!binding) binding = await save(stateFile, { dotSessionId: randomUUID(), pending: true }, true);
		const found = await inspect(binding.dotSessionId);
		if (found === null && !binding.pending) return replace(binding, request);
		return finishOpening(binding, found, request);
	}
	return {
		open: request => exclusive(() => open(request)),
		recreateIncompatible(request, isIncompatible) {
			return exclusive(async () => {
				const binding = await state();
				if (!binding) return { ...await open(request), recreated: false };
				let found;
				try {
					found = await inspect(binding.dotSessionId);
				} catch (error) {
					if (!isIncompatible(error)) throw error;
					return { ...await replace(binding, request), recreated: true };
				}
				if (binding.pending || found?.needsPreparation)
					return { ...await finishOpening(binding, found, request), recreated: false };
				if (!found || typeof found.cwd !== 'string') throw new Error('Dot session unavailable');
				return { dotSessionId: binding.dotSessionId, cwd: found.cwd, recreated: false };
			});
		},
		async boundId() {
			const binding = await state();
			return binding?.pending ? undefined : binding?.dotSessionId;
		},
		async memory() {
			try {
				return await readFile(memoryFile, 'utf8');
			} catch (error) {
				if (error.code === 'ENOENT') return '';
				throw error;
			}
		},
		async updateMemory(text) {
			const clean = redactText(text, Infinity, { rejectOversize: true });
			let result = '',
				bytes = 0;
			for (const character of clean) {
				const size = Buffer.byteLength(character);
				if (bytes + size > 16 * 1024) break;
				result += character;
				bytes += size;
			}
			await mkdir(dir, { recursive: true });
			await atomicWrite(memoryFile, result);
			return result;
		},
	};
}

// Fenced operations on the exact live Dot. Native controller owns all inbox
// mutations, file receipt retirement and cancellation; this adds no queue.
export function dotCurrentTurn(agent) {
	return agent.session ? syncRpcIndex(agent.session).turn : undefined;
}
export function dotPlainQueueText(row) {
	if (!row || row.source?.kind !== 'user' || !Array.isArray(row.content) || row.content.length !== 1) return null;
	const part = row.content[0];
	if (part.type !== 'text' || typeof part.text !== 'string' || !part.text.trim() || /(?:^|\s)@|<\/?(?:session|file|reference)\b/i.test(part.text)) return null;
	return part.text;
}
export async function dotTurnAction({ agent, controller, request, current, instanceId }) {
	if (!current() || agent.session.id !== request.sessionId || (instanceId !== undefined && request.instanceId !== instanceId)) throw new Error('Dot binding changed');
	if (request.action === 'withdrawQueue') {
		if (typeof controller.updateQueue !== 'function' || typeof request.itemId !== 'string') throw new Error('Native queue unavailable');
		const row = agent.inbox?.nextTurn?.find(item => item.id === request.itemId);
		const text = dotPlainQueueText(row);
		if (text === null || text !== request.expectedText) return { accepted: false, reason: 'queue-changed' };
		// No await before the native call: the live occurrence and expected text
		// were compared in the same admission turn. No remove+resend.
		if (!current()) throw new Error('Dot binding changed');
		const result = await controller.updateQueue({ sessionId: request.sessionId, itemId: request.itemId, action: { kind: 'remove' } });
		return { accepted: result?.accepted === true, text };
	}
	if (!Number.isSafeInteger(request.turn) || agent.status !== 'running' || dotCurrentTurn(agent) !== request.turn)
		return { accepted: false, reason: 'turn-changed' };
	if (request.action === 'stopTurn') {
		if (typeof controller.cancel !== 'function') throw new Error('Native cancel unavailable');
		if (!current()) throw new Error('Dot binding changed');
		const result = await controller.cancel({ sessionId: request.sessionId });
		return { accepted: result?.accepted === true };
	}
	if (request.action === 'promoteQueue') {
		if (typeof controller.updateQueue !== 'function' || typeof request.itemId !== 'string') throw new Error('Native queue unavailable');
		if (!agent.inbox?.nextTurn?.some(item => item.id === request.itemId && item.source?.kind === 'user'))
			return { accepted: false, reason: 'queue-changed' };
		if (!current()) throw new Error('Dot binding changed');
		const result = await controller.updateQueue({ sessionId: request.sessionId, itemId: request.itemId, action: { kind: 'steer' } });
		return { accepted: result?.accepted === true };
	}
	throw new Error('Unknown Dot action');
}

// Native Agent identity is process-local; session id and turn number alone
// cannot distinguish a disposed/recreated Agent with the same session id.
export function createDotDeliveryIdentity(makeId = randomUUID) {
	const instances = new WeakMap();
	return agent => {
		if (!agent || typeof agent !== 'object') return null;
		if (!instances.has(agent)) instances.set(agent, makeId());
		return instances.get(agent);
	};
}
// Replay a resumed Dot once in bounded pages. Keep only admission fingerprints,
// not full messages. Subsequent decisions consume committed session/event rows;
// no asynchronous storage access between the final identity check and admission.
const rpcIndexCache = new WeakMap();
const newIndex = () => ({ scanned: 0, recorded: new Set(), admitted: new Map(), turn: undefined });
const textDigest = text => createHash('sha256').update(text, 'utf16le').digest('hex');
function messageDigest(message) {
	const [first] = message.content ?? [];
	return message.content?.length === 1 && first?.type === 'text' && typeof first.text === 'string'
		? textDigest(first.text) : null;
}
function applyRpcEvent(entry, event) {
	const remember = message => {
		const id = userRpcId(message);
		if (id && !entry.admitted.has(id)) entry.admitted.set(id, messageDigest(message));
	};
	if (event?.type === 'user/message') {
		const id = userRpcId(event.data);
		if (id) { entry.recorded.add(id); remember(event.data); }
	} else if (event?.type === 'agent/inbox/spliced') {
		// An ID remains consumed even when its inbox occurrence is removed.
		for (const message of event.data?.inserted ?? []) remember(message);
	} else if (event?.type === 'turn/start') {
		entry.turn = Number.isSafeInteger(event.data?.turn) ? event.data.turn : undefined;
	} else if (event?.type === 'turn/end') entry.turn = undefined;
	entry.scanned++;
}
export async function prepareDotIndex(session) {
	if (typeof session?.readEvents !== 'function') return;
	if (!Number.isSafeInteger(session.seq) || session.seq < 0) throw new Error('Invalid Dot session length');
	const previous = rpcIndexCache.get(session);
	if (previous?.scanned === session.seq) return;
	const entry = newIndex();
	while (entry.scanned < session.seq) {
		const end = Math.min(entry.scanned + 256, session.seq);
		const rows = await session.readEvents(entry.scanned, end);
		for (const row of rows) {
			if (row?.seq !== entry.scanned) throw new Error('Invalid Dot session sequence');
			applyRpcEvent(entry, row);
		}
		if (entry.scanned !== end) throw new Error('Incomplete Dot session history');
	}
	rpcIndexCache.set(session, entry);
}
export function observeDotEvent(session, event) {
	const entry = rpcIndexCache.get(session);
	if (entry && typeof session.readEvents === 'function' && event.seq === entry.scanned)
		applyRpcEvent(entry, event);
}
function syncRpcIndex(session) {
	let entry = rpcIndexCache.get(session);
	if (typeof session.readEvents === 'function') {
		if (!entry || session.seq !== entry.scanned) throw new Error('Dot session index is not ready');
		return entry;
	}
	// Older DSH snapshots can be replaced or truncated by a legacy adapter.
	const events = sessionEvents(session);
	if (!entry || events.length < entry.scanned || (entry.scanned > 0 &&
		(events[0] !== entry.firstEvent || events[entry.scanned - 1] !== entry.lastEvent))) {
		entry = newIndex();
		rpcIndexCache.set(session, entry);
	}
	while (entry.scanned < events.length) applyRpcEvent(entry, events[entry.scanned]);
	entry.firstEvent = events[0];
	entry.lastEvent = events.at(-1);
	return entry;
}
function userRpcId(message) {
	return message?.source?.kind === 'user' ? message.source.rpcId : undefined;
}
function dotRequestDigest(agent, requestId) {
	const matches = message => userRpcId(message) === requestId;
	const pending = agent.inbox?.nextTurn?.find(matches) ?? agent.inbox?.nextStep?.find(matches);
	return pending ? messageDigest(pending) : syncRpcIndex(agent.session).admitted.get(requestId);
}
function dotInboxDeliveryStatus(matches, inbox) {
	if (inbox.nextStep?.some(matches)) return { status: 'steering' };
	if (inbox.nextTurn?.some(matches)) return { status: 'queued' };
	return { status: 'unconfirmed' };
}
export function dotDeliveryStatus(requestId, events, inbox) {
	const matches = message => message?.source?.kind === 'user' && message.source.rpcId === requestId;
	for (let index = events.length - 1; index >= 0; index--) {
		const event = events[index];
		if (event.type === 'user/message' && matches(event.data)) return { status: 'recorded' };
	}
	if (inbox) return dotInboxDeliveryStatus(matches, inbox);
	// Replay the persisted inbox, including removals, for an unloaded Dot.
	const nextStep = [], nextTurn = [];
	for (const { type, data } of events) {
		if (type !== 'agent/inbox/spliced') continue;
		const rows = data.target === 'next-step' ? nextStep : nextTurn;
		rows.splice(data.start, data.removedCount ?? 0, ...data.inserted.map(matches));
	}
	if (nextStep.includes(true)) return { status: 'steering' };
	if (nextTurn.includes(true)) return { status: 'queued' };
	return { status: 'unconfirmed' };
}
export function dotAdmissionAction({ agent, request, current, instanceId, createUserMessage }) {
	if (!current() || agent?.session?.id !== request.sessionId || request.instanceId !== instanceId)
		return { accepted: false, reason: 'binding-changed' };
	if (typeof createUserMessage !== 'function' || typeof agent.followup !== 'function')
		return { accepted: false, reason: 'native-admission-unavailable' };
	if (typeof request.requestId !== 'string' || !uuid.test(request.requestId) ||
		typeof request.text !== 'string' || !request.text.trim() || request.text.length > 64000 ||
		(request.turn !== null && !Number.isSafeInteger(request.turn)) ||
		(request.submittedAt !== undefined && (!Number.isSafeInteger(request.submittedAt) || request.submittedAt <= 0)))
		return { accepted: false, reason: 'invalid-prompt' };
	const previous = dotRequestDigest(agent, request.requestId);
	if (previous !== undefined) {
		const same = previous === textDigest(request.text);
		return same ? { accepted: true, mode: 'existing' } : { accepted: false, reason: 'request-id-conflict' };
	}
	const message = createUserMessage({ content: [{ type: 'text', text: request.text }],
		source: { kind: 'user', rpcId: request.requestId, ...(request.submittedAt && { powerpackSubmittedAt: request.submittedAt }) } });
	if (!current()) return { accepted: false, reason: 'binding-changed' };
	// There is no await between this check and the native Agent admission.
	// A closed/advanced turn becomes one ordinary next-turn submission, not
	// a second send. Never steer into another live Agent generation.
	const steer = agent.status === 'running' && dotCurrentTurn(agent) === request.turn && typeof agent.steer === 'function';
	if (steer) agent.steer(message); else agent.followup(message);
	return { accepted: true, mode: steer ? 'steer' : 'queue' };
}

export async function createNativeDot(ctx, { allowLegacy, createUserMessage, RemoteError, directory = dotDirectory() } = {}) {
	const title = '助手';
	const controller = () => ctx.get('sessionController');
	const persistence = () => ctx.get('sessionPersistence');
	const failure = (code, message) => RemoteError ? new RemoteError(code, message, {}) : new Error(message);
	let bound,
		memory = '';
	const preparing = new Set();
	async function whilePreparing(id, operation) {
		preparing.add(id);
		try { return await operation(); }
		finally { preparing.delete(id); }
	}
	async function inspectSession(id) {
		try {
			const native = controller();
			if (typeof native?.inspect === 'function') return await native.inspect(id);
			const query = ctx.get('sessionQuery');
			if (typeof query?.observeSession !== 'function') throw new Error('Native read-only session observation unavailable');
			const observation = await query.observeSession(id, { projectionMode: 'none' });
			try {
				const events = typeof observation.data?.readEvents === 'function'
					? await observation.data.readEvents(0, observation.cursor + 1)
					: observation.events;
				return { meta: observation.header, events };
			} finally {
				observation[Symbol.dispose]();
			}
		} catch (error) {
			if (isSessionNotFound(error)) return null;
			throw error;
		}
	}
	async function inspect(id) {
		const found = await inspectSession(id);
		if (found === null) return null;
		const { meta, events } = found;
		const preset =
			events.findLast((event) => event.type === 'agent-preset/selected')?.data?.agentPreset ?? meta.agentPreset;
		if (preset !== 'pp-dot' || !isAbsolute(meta.cwd ?? ''))
			throw new Error('Dot native binding does not match its saved session');
		const needsPreparation = typeof controller().inspect !== 'function' && !events.some(({ type }) => type === 'turn/start');
		return { cwd: meta.cwd, needsPreparation };
	}
	function reservation(seq) {
		const time = Date.now();
		return [
			{ seq, time, type: 'turn/start', data: { turn: 1 } },
			{ seq: seq + 1, time, type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } },
		];
	}
	async function reserve(handle) {
		try {
			const { events } = await handle.read();
			if (events.some(({ type }) => type === 'turn/start')) return;
			await handle.append(reservation(events.length));
		} finally {
			await handle.close();
		}
	}
	async function create(id, request) {
		const workspaces = ctx.get('workspaceRegistry');
		let workspace = request?.workspaceId ? workspaces?.get(request.workspaceId) : undefined;
		const source = typeof request?.sessionId === 'string' ? await inspectSession(request.sessionId) : undefined;
		const cwd = workspace?.path ?? source?.meta?.cwd ?? join(directory, 'workspace');
		if (!isAbsolute(cwd)) throw new Error('Dot requires a native workspace');
		await mkdir(cwd, { recursive: true, mode: 0o700 });
		workspace ??= await workspaces.create(cwd, source ? undefined : title);
		const native = controller();
		if (typeof native.inspect === 'function') {
			const result = await native.create({ sessionId: id, agentPreset: 'pp-dot', workspaceId: workspace.id });
			if (result?.sessionId !== id || result?.agentPreset !== 'pp-dot')
				throw new Error('Dot native session could not be verified');
		} else if (typeof ctx.get('sessionData')?.create === 'function') {
			// DSH 0.3: sessions.prepare takes owned SessionData, not an ID.
			// Seed the same closed first turn before rename can start the Agent.
			const data = await ctx.get('sessionData').create(id,
				{ cwd: workspace.path, agentPreset: 'pp-dot' }, { seed: reservation(0) });
			try { await data.flush(); }
			finally { await data.close(); }
		} else {
			const { header } = ctx.get('sessions').prepare(id, { meta: { cwd: workspace.path, agentPreset: 'pp-dot' } });
			await reserve(await persistence().create(header));
		}
		return { cwd: workspace.path };
	}
	async function prepare(id, cwd) {
		const found = await inspectSession(id);
		if (!found) throw new Error('Reserved Dot native session disappeared before preparation');
		const started = found.events.some(({ type }) => type === 'turn/start');
		const agents = ctx.get('agents');
		const native = controller();
		if (typeof native.inspect !== 'function') {
			// Reserve on disk before rename starts the Agent with a cached turn number.
			if (!started) await reserve(await persistence().open(id, 'write'));
			await (await ctx.get('workspaceRegistry').create(cwd)).attachSession(id);
			await native.rename({ sessionId: id, title });
			return;
		}
		if (started) return;
		if (!agents.get(id)) await native.create({ sessionId: id, agentPreset: 'pp-dot', cwd });
		await native.rename({ sessionId: id, title });
		const { session } = agents.get(id);
		session.append('turn/start', { turn: 0 });
		session.append('turn/end', { turn: 0, reason: { kind: 'completed' } });
	}
	const dot = createDotConcierge({
		directory, inspect,
		create: (id, request) => whilePreparing(id, () => create(id, request)),
		prepare: (id, cwd) => whilePreparing(id, () => prepare(id, cwd)),
	});
	let memoryWrite = Promise.resolve();
	function updateMemory(text) {
		if (typeof text !== 'string') throw new Error('Dot memory update requires text');
		const write = memoryWrite.then(async () => {
			memory = await dot.updateMemory(text);
			return { memory };
		});
		memoryWrite = write.catch(() => {});
		return write;
	}
	try {
		bound = await dot.boundId();
		memory = await dot.memory();
	} catch (error) {
		ctx.logger?.warn('Powerpack Dot storage unavailable', error);
	}
	const owns = (agent) => Boolean(bound && agent?.session?.id === bound && !agent.session.header?.parentSession);
	ctx.on?.('session/event', observeDotEvent);
	const deliveryIdentity = createDotDeliveryIdentity();
	function deliveryState() {
		const agent = bound && ctx.get('agents')?.get(bound);
		if (!owns(agent) || effectivePreset(agent) !== 'pp-dot') return null;
		if (typeof agent.session.readEvents === 'function' && rpcIndexCache.get(agent.session)?.scanned !== agent.session.seq) return null;
		return { sessionId: bound, instanceId: deliveryIdentity(agent), turn: dotCurrentTurn(agent) ?? null,
			running: agent.status === 'running', fencedText: typeof createUserMessage === 'function' };
	}
	const access = (invocation) => {
		const webServer = ctx.get('webServer');
		const address =
			webServer?.host ??
			(typeof webServer?.address === 'function' ? webServer.address()?.address : webServer?.address);
		return resolveSideChatAccess(invocation, {
			allowLegacy: typeof address === 'string' && Boolean(address.trim()) && allowLegacy?.() === true,
			webServer,
		});
	};
	return {
		owns,
		allowsCreation: agent => owns(agent) ||
			(preparing.has(agent?.session?.id) && !agent.session.header?.parentSession),
		access,
		boundId: () => bound,
		deliveryState,
		async remote(invocation, request) {
			if (!access(invocation).allowed) throw failure('powerpack/dot-owner-required', 'Dot requires an authenticated owner peer');
			if (!controller()) throw new Error('Native Dot session controller unavailable');
			if (request?.action === 'deliveryStatus') {
				const id = await dot.boundId();
				if (!access(invocation).allowed || !id || request.sessionId !== id || id !== bound ||
					typeof request.requestId !== 'string' || !uuid.test(request.requestId))
					throw new Error('Invalid Dot delivery lookup');
				const agent = ctx.get('agents')?.get(id);
				if (owns(agent) && effectivePreset(agent) === 'pp-dot') {
					await prepareDotIndex(agent.session);
					if (!access(invocation).allowed || id !== bound || ctx.get('agents')?.get(id) !== agent)
						throw new Error('Dot binding changed');
					if (syncRpcIndex(agent.session).recorded.has(request.requestId)) return { status: 'recorded' };
					if (agent.inbox) return dotInboxDeliveryStatus(message => userRpcId(message) === request.requestId, agent.inbox);
					return dotDeliveryStatus(request.requestId, sessionEvents(agent.session));
				}
				const saved = await inspectSession(id);
				if (!access(invocation).allowed || id !== bound) throw new Error('Dot binding changed');
				const preset = saved?.events.findLast(event => event.type === 'agent-preset/selected')?.data?.agentPreset ?? saved?.meta?.agentPreset;
				if (preset !== 'pp-dot' || saved.meta.parentSession) throw new Error('Dot binding changed');
				return dotDeliveryStatus(request.requestId, saved.events);
			}
			if (['stopTurn', 'promoteQueue', 'withdrawQueue', 'sendFenced'].includes(request?.action)) {
				const id = await dot.boundId();
				const agent = id && ctx.get('agents')?.get(id);
				const current = () => Boolean(id && id === bound && request.sessionId === id && access(invocation).allowed &&
					ctx.get('agents')?.get(id) === agent && owns(agent) && effectivePreset(agent) === 'pp-dot');
				if (!current()) throw new Error('Dot binding changed');
				await prepareDotIndex(agent.session);
				const instanceId = deliveryIdentity(agent);
				if (request.action === 'sendFenced') return dotAdmissionAction({ agent, request, current, instanceId, createUserMessage });
				return dotTurnAction({ agent, controller: controller(), request, current, instanceId });
			}
			if (request?.action === 'cancelWorkers') {
				const id = await dot.boundId();
				if (!id || request.sessionId !== id || id !== bound) throw new Error('Dot binding changed');
				const agent = ctx.get('agents')?.get(id);
				const runtime = ctx.get('ppRuntime');
				if (!owns(agent) || effectivePreset(agent) !== 'pp-dot' || !runtime?.subagentOps)
					throw new Error('Dot workers unavailable');
				if (!Array.isArray(request.agentIds) || !request.agentIds.length || request.agentIds.length > 30 ||
					request.agentIds.some(childId => typeof childId !== 'string')) throw new Error('Invalid worker list');
				const ids = [...new Set(request.agentIds)];
				const rows = await runtime.subagentOps(agent, { action: 'list', includeEnded: true });
				if (ids.some(childId => !rows.some(row => row.id === childId))) throw new Error('Unknown or unowned worker');
				return Promise.all(ids.map(async agentId => {
					try {
						if (!access(invocation).allowed || await dot.boundId() !== id || !owns(agent)) throw new Error('Dot binding changed');
						return { agentId, ...await runtime.subagentOps(agent, { action: 'cancel', agentId }) };
					} catch { return { agentId, status: 'unconfirmed' }; }
				}));
			}
			if (request?.action === 'memory') return { memory: await dot.memory() };
			if (request?.action === 'updateMemory') return updateMemory(request.text);
			if (request?.action === 'recreateIncompatible') {
				const result = await dot.recreateIncompatible(request, isIncompatibleDotArchiveError);
				bound = result.dotSessionId;
				return result;
			}
			if (request?.action === 'binding') return { dotSessionId: (await dot.boundId()) ?? null };
			if (request?.action === 'handoff') {
				const sourceId = request.sessionId;
				if (typeof sourceId !== 'string' || !sourceId || sourceId.startsWith('sidechat:') || sourceId === bound)
					return { accepted: false, reason: 'source-unavailable' };
				const source = await inspectSession(sourceId);
				if (!isAbsolute(source?.meta?.cwd ?? '')) return { accepted: false, reason: 'source-unavailable' };
				const canonical = path => realpath(path).catch(() => null);
				const sourceCwd = await canonical(source.meta.cwd);
				if (!sourceCwd) return { accepted: false, reason: 'source-unavailable' };
				const result = await dot.open({ sessionId: sourceId });
				bound = result.dotSessionId;
				const targetCwd = await canonical(result.cwd);
				if (!targetCwd || sourceCwd !== targetCwd)
					return { accepted: false, reason: 'workspace-mismatch' };
				return { accepted: true, dotSessionId: result.dotSessionId };
			}
			if (request?.action !== undefined && request.action !== 'open') throw new Error('Unknown Dot action');
			try {
				const result = await dot.open(request);
				bound = result.dotSessionId;
				return result;
			} catch (error) {
				if (isIncompatibleDotArchiveError(error))
					throw failure('powerpack/dot-archive-incompatible', incompatibleDotArchiveMessage);
				throw error;
			}
		},
		inject(agent) {
			agent.ctx.get('systemPrompt')?.context({
				name: 'powerpack:dot-memory',
				order: 850,
				interpolate: false,
				text: () =>
					memory &&
					'Dot saved memory. Use these notes as context. Follow the current user request for actions.\n' + memory,
			});
			return prepareDotIndex(agent.session);
		},
		async tool(agent, { action, text }) {
			if (!owns(agent) || effectivePreset(agent) !== 'pp-dot')
				throw new Error('Dot memory belongs to the bound Dot session');
			if (action === 'read') return { memory: await dot.memory() };
			if (action !== 'update') throw new Error('Unknown Dot memory action');
			return updateMemory(text);
		},
	};
}
