import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { redactText } from './cross-session.js';
import { effectivePreset } from './sandbox-pin.js';
import { resolveSideChatAccess } from './sidechat-host.js';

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
	const ready = (id) => join(dir, 'ready-' + id + '.json');
	async function state() {
		let binding = await readBinding(stateFile);
		const seen = new Set();
		while (binding) {
			const id = binding.dotSessionId;
			if (seen.has(id)) throw new Error('Corrupt Dot replacement chain');
			seen.add(id);
			const next = await readBinding(replacement(id));
			if (!next) {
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
		await save(stateFile, binding);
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
	return {
		async open(request) {
			return exclusive(async () => {
				let binding = await state();
				if (!binding) binding = await save(stateFile, { dotSessionId: randomUUID(), pending: true }, true);
				let found = await inspect(binding.dotSessionId);
				if (found === null && !binding.pending) {
					binding = await save(
						replacement(binding.dotSessionId),
						{ dotSessionId: randomUUID(), pending: true },
						true,
					);
					found = await inspect(binding.dotSessionId);
				}
				if (found === null) {
					if ((await state())?.dotSessionId !== binding.dotSessionId)
						throw new Error('Dot session changed during creation');
					try {
						found = await create(binding.dotSessionId, request);
					} catch (error) {
						// Another process may already have created the same reserved native session.
						found = await inspect(binding.dotSessionId);
						if (found === null) throw error;
					}
				}
				if (!found || typeof found.cwd !== 'string') throw new Error('Invalid Dot native session');
				if (binding.pending) {
					await prepare?.(binding.dotSessionId, found.cwd);
					await confirm(binding.dotSessionId);
				}
				return { dotSessionId: binding.dotSessionId, cwd: found.cwd };
			});
		},
		async boundId() {
			return (await state())?.dotSessionId;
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
			const clean = redactText(text, Infinity);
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

export async function createNativeDot(ctx, { allowLegacy, directory = dotDirectory() } = {}) {
	const title = '✦ Dot 首席助手';
	const controller = () => ctx.get('sessionController');
	let bound,
		memory = '';
	async function inspectSession(id) {
		try {
			return await controller().inspect(id);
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
		return { cwd: meta.cwd };
	}
	async function create(id, request) {
		const workspaces = ctx.get('workspaceRegistry');
		let workspace = request?.workspaceId ? workspaces?.get(request.workspaceId) : undefined;
		const source = typeof request?.sessionId === 'string' ? await inspectSession(request.sessionId) : undefined;
		const cwd = workspace?.path ?? source?.meta?.cwd ?? join(directory, 'workspace');
		if (!isAbsolute(cwd)) throw new Error('Dot requires a native workspace');
		await mkdir(cwd, { recursive: true, mode: 0o700 });
		workspace ??= await workspaces.create(cwd, source ? undefined : title);
		bound = id;
		const result = await controller().create({ sessionId: id, agentPreset: 'pp-dot', workspaceId: workspace.id });
		if (result?.sessionId !== id || result?.agentPreset !== 'pp-dot')
			throw new Error('Dot native session could not be verified');
		return { cwd: workspace.path };
	}
	async function prepare(id, cwd) {
		const { events } = await controller().inspect(id);
		if (events.some(({ type }) => type === 'turn/start')) return;
		bound = id;
		const agents = ctx.get('agents');
		if (!agents.get(id)) await controller().create({ sessionId: id, agentPreset: 'pp-dot', cwd });
		await controller().rename({ sessionId: id, title });
		const { session } = agents.get(id);
		// Reserve turn zero so the host cannot reuse Dot as an ordinary empty draft.
		// This initializes the projection without adding messages or calling a model.
		session.append('turn/start', { turn: 0 });
		session.append('turn/end', { turn: 0, reason: { kind: 'completed' } });
	}
	const dot = createDotConcierge({ directory, inspect, create, prepare });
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
		access,
		boundId: () => bound,
		async remote(invocation, request) {
			if (!access(invocation).allowed) throw new Error('Dot requires an authenticated owner peer');
			if (!controller()) throw new Error('Native Dot session controller unavailable');
			if (request?.action === 'memory') return { memory: await dot.memory() };
			if (request?.action === 'updateMemory') return updateMemory(request.text);
			if (request?.action === 'binding') return { dotSessionId: (await dot.boundId()) ?? null };
			if (request?.action !== undefined && request.action !== 'open') throw new Error('Unknown Dot action');
			const result = await dot.open(request);
			bound = result.dotSessionId;
			return result;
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
