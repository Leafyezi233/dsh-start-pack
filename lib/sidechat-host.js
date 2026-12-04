import { createSideChatManager, buildMainSessionSnapshot } from './sidechat.js';
import { isToolFailure } from './checkpoint-evidence.js';
import { enforceReadonly } from './sandbox-pin.js';
import { isMainAgent, modelRouteOf, sessionEvents } from './host-observation.js';
import { redactText } from './cross-session.js';
import { createAssistantView } from './sidechat-stream.js';

// Only trust the identity placed on the invocation by the native Gateway.
// Older gateways that cannot expose an authenticated principal fail closed.
const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost', '::ffff:127.0.0.1']);
export function isLoopbackServer(webServer) {
	const host =
		webServer?.host ??
		(typeof webServer?.address === 'function' ? webServer.address?.()?.address : webServer?.address);
	if (typeof host !== 'string' || !host.trim()) return true; // 宿主未暴露地址时不误杀本机单测/进程
	return LOOPBACK_HOSTS.has(host.trim().toLowerCase());
}
// Single source of truth for SideChat access. Never weakens native owner auth and
// only allows the legacy local actor when the host exposes no principal at all.
export function resolveSideChatAccess(invocation, { sideChatEnabled = true, allowLegacy = false, webServer } = {}) {
	if (!sideChatEnabled) return { allowed: false, actor: null, mode: 'disabled' };
	const principal = invocation?.peer?.principal;
	if (principal?.kind === 'owner') return { allowed: true, actor: 'owner', mode: 'native-owner' };
	if (principal != null) return { allowed: false, actor: null, mode: 'non-owner-denied' };
	if (!allowLegacy) return { allowed: false, actor: null, mode: 'principal-missing' };
	if (!isLoopbackServer(webServer)) return { allowed: false, actor: null, mode: 'non-loopback-denied' };
	return { allowed: true, actor: 'legacy-local', mode: 'legacy-local-opt-in' };
}
function sameRoute(left, right) {
	return left?.provider === right?.provider && left?.model === right?.model;
}
async function modelCatalog(llm) {
	const providers = llm?.listProviders?.() ?? [];
	const results = await Promise.allSettled(
		providers.map(async ({ id, name }) => {
			const models = (await llm.listModels(id))
				.filter((model) => typeof model?.id === 'string' && model.id)
				.map((model) => ({ id: model.id, name: model.name || model.id }));
			return { id, name: name || id, models };
		}),
	);
	return {
		groups: results.flatMap((row) => (row.status === 'fulfilled' && row.value.models.length ? [row.value] : [])),
	};
}

export function createNativeSideChat(
	ctx,
	runtime,
	{ setSandboxMode, createUserMessage, allowLegacy = () => false } = {},
) {
	const agents = () => ctx.get('agents');
	const presets = () => ctx.get('agentPresets');
	const available = () =>
		runtime.feature('sideChat') &&
		typeof agents()?.create === 'function' &&
		typeof presets()?.mount === 'function' &&
		typeof setSandboxMode === 'function' &&
		typeof createUserMessage === 'function';
	const main = (id) => {
		const agent = runtime.agentOf(id);
		return isMainAgent(agent) && runtime.mainAgents().includes(agent) ? agent : null;
	};
	const targets = new WeakMap(), ownedInputs = new WeakMap();
	// Only the exact admission staged by this adapter may run a companion.
	ctx.on('agent/pre-step', async ({ agent, messages }, next) => {
		if (!agent?.session?.id?.startsWith('sidechat:')) return next();
		const id = ownedInputs.get(agent);
		if (!id || messages.some(message => message.source?.kind === 'user' || (message.source?.kind === 'powerpack-side-observation' && message.id !== id)))
			return { kind: 'reject', reason: 'Open SideChat from its source conversation' };
		return next();
	});
	function matchesTarget(handle) {
		const binding = targets.get(handle);
		const target = binding && main(binding.targetSessionId);
		return Boolean(
			target &&
				target === binding.target &&
				(binding.explicit || sameRoute(modelRouteOf(target), binding.selection)),
		);
	}
	function changeReason(handle) {
		const binding = targets.get(handle);
		const target = binding && main(binding.targetSessionId);
		if (!target || target !== binding.target) return 'target-changed';
		if (!binding.explicit && !sameRoute(modelRouteOf(target), binding.selection)) return 'model-changed';
		return null;
	}
	function checkTarget(handle) {
		if (!matchesTarget(handle)) throw new Error('Selected main session or model changed; reopen SideChat');
	}
	async function validateModel(selection, targetSessionId) {
		const llm = ctx.get('llm');
		if (!llm) return sameRoute(selection, modelRouteOf(main(targetSessionId)));
		try {
			const { provider, model } = selection;
			return (
				llm.listProviders().some(({ id }) => id === provider) &&
				(await llm.listModels(provider)).some(({ id }) => id === model)
			);
		} catch {
			return false;
		}
	}

	const policy = (handle) => {
		const agent = handle?.agent,
			session = agent?.session;
		return {
			mode: agent?.ctx.get('sandboxPolicy')?.resolve?.({ session })?.mode,
			approval: agent?.ctx.get('approval')?.effectivePolicy?.(session),
		};
	};
	const actorAllowed = (actor) =>
		actor === 'owner' ||
		(actor === 'legacy-local' && allowLegacy() === true && isLoopbackServer(ctx.get('webServer')));
	const authorize = (actor, id) =>
		actorAllowed(actor) && available() && typeof id === 'string' && Boolean(main(id));
	const adapter = {
		authorize,
		validateModel,
		matchesTarget,
		changeReason,
		hasRecentError: (actor, id) =>
			authorize(actor, id) && sessionEvents(main(id).session).slice(-12).some(isToolFailure),
		context: async (actor, id) => (authorize(actor, id) ? runtime.statusFor(main(id)).context : null),
		list: async (actor) =>
			actorAllowed(actor) && available()
				? runtime.mainAgents().map((agent) => {
						const status = runtime.statusFor(agent);
						return {
							id: agent.session.id,
							preset: status.preset,
							route: modelRouteOf(agent),
							context: status.context,
							hasRecentError: sessionEvents(agent.session).slice(-12).some(isToolFailure),
							activeSubagents: status.activeSubagents ?? status.swarm.leases.filter((l) => l.agentId).length,
						};
					})
				: [],
		snapshot: async (actor, id) => {
			if (!authorize(actor, id)) return null;
			return buildMainSessionSnapshot(main(id), runtime);
		},
		policy,
		async create({ id, targetSessionId, modelSelection }) {
			if (!available()) throw new Error('SideChat native adapter unavailable');
			const target = main(targetSessionId),
				cwd = target?.session.header?.cwd,
				selection = modelSelection ?? modelRouteOf(target);
			if (!cwd || typeof selection?.provider !== 'string' || typeof selection?.model !== 'string')
				throw new Error('Main session model or workspace unavailable');
			const handle = await agents().create({
				sessionId: id,
				meta: { cwd, agentPreset: 'pp-review' },
				agentOptions: { provider: selection.provider, model: selection.model },
				setup: async (child) => {
					await presets().mount(child, 'pp-review');
				},
			});
			try {
				if (
					handle?.agent?.session?.id !== id ||
					typeof handle?.dispose !== 'function' ||
					typeof handle.agent.followup !== 'function' ||
					typeof handle.agent.whenIdle !== 'function'
				)
					throw new Error('Native sidecar handle unavailable');
				enforceReadonly(handle.agent, setSandboxMode, { approvalNever: true });
				targets.set(handle, { targetSessionId, target, selection, explicit: modelSelection != null });
				checkTarget(handle);
				return handle;
			} catch (error) {
				await handle?.dispose?.();
				throw error;
			}
		},
		async run(handle, message, emit, progress = () => {}, replace) {
			if (!available()) throw new Error('SideChat disabled');
			const agent = handle.agent,
				session = agent.session;
			if (policy(handle).mode !== 'read-only' || policy(handle).approval !== 'never')
				throw new Error('Native read-only policy unavailable');
			const view = createAssistantView(agent, { emit, replace });
			const seen = new Set();
			const first = sessionEvents(session).at(-1)?.seq ?? -1;
			const receive = (s, event) => {
				if (s !== session || !Number.isInteger(event?.seq) || event.seq <= first || seen.has(event.seq)) return;
				seen.add(event.seq);
				if (['assistant/message', 'assistant/attempt'].includes(event.type)) view.settle(event);
				else if (event.type === 'tool/call' || event.type === 'tool/result')
					progress({
						tool: redactText(event.data?.name ?? event.data?.toolName ?? 'tool', 80),
						state: event.type === 'tool/call' ? 'running' : event.data?.error ? 'error' : 'complete',
					});
			};
			const unlisten = ctx.on('session/event', receive);
			let stopStream;
			try {
				stopStream = ctx.on('agent/assistant-stream', view.frame);
			} catch {
				/* old host: settled messages only */
			}
			try {
				checkTarget(handle);
				const input = createUserMessage({ content: [{ type: 'text', text: message }],
					source: { kind: 'powerpack-side-observation', form: 'recall' } });
				ownedInputs.set(agent, input.id);
				await agent.followup(input);
				await agent.whenIdle();
				// Replay any completed events that arrived before the listener was attached.
				const events = sessionEvents(session);
				for (const event of events) receive(session, event);
				const end = events.findLast((event) => event.type === 'turn/end' && event.seq > first);
				if (['error', 'blocked', 'aborted'].includes(end?.data?.reason?.kind))
					throw new Error('Native SideChat turn did not complete');
			} finally {
				ownedInputs.delete(agent);
				view.finish();
				if (typeof stopStream === 'function') stopStream();
				if (typeof unlisten === 'function') unlisten();
			}
		},
		cancel: async (handle) => {
			if (typeof handle.agent?.cancel !== 'function') return false;
			await handle.agent.cancel({ kind: 'user' });
			return true;
		},
		dispose: async (handle) => {
			await handle.dispose();
			try { await ctx.get('workspaceRegistry')?.archiveSession?.(handle.agent.session.id); }
			catch { /* Optional native archive; browser namespace filtering remains in force. */ }
		},
	};
	const manager = createSideChatManager(adapter);
	let timer = null;
	const start = () => {
		if (timer) return;
		timer = setInterval(() => void manager.sweep().catch(() => {}), 60_000);
		timer.unref?.();
	};
	const resolveAccess = (invocation) =>
		resolveSideChatAccess(invocation, {
			sideChatEnabled: runtime.feature('sideChat'),
			allowLegacy: allowLegacy() === true,
			webServer: ctx.get('webServer'),
		});
	const check = (invocation) => {
		const access = resolveAccess(invocation);
		if (!access.allowed)
			throw new Error(
				access.mode === 'non-loopback-denied'
					? 'Legacy SideChat requires a loopback web server'
					: 'SideChat requires an authenticated owner peer',
			);
		if (!available()) throw new Error('SideChat unavailable');
		return access.actor;
	};
	return {
		available,
		access: (invocation) => resolveAccess(invocation),
		list: (invocation) => manager.list(check(invocation)),
		models: (invocation) => {
			check(invocation);
			return modelCatalog(ctx.get('llm'));
		},
		ask: (invocation, request) => {
			const actor = check(invocation);
			start();
			return manager.ask(actor, request);
		},
		resolve: (invocation, request) => manager.resolve(check(invocation), request),
		poll: (invocation, request) => manager.poll(check(invocation), request?.sideSessionId, request?.targetSessionId),
		stop: (invocation, request) => manager.stop(check(invocation), request),
		reset: (invocation, request) => manager.reset(check(invocation), request),
		close: (invocation, request) => manager.close(check(invocation), request?.sideSessionId, request?.targetSessionId),
		async dispose() {
			if (timer) clearInterval(timer);
			timer = null;
			await manager.dispose();
		},
	};
}
