import { createSideChatManager, buildMainSessionSnapshot } from './sidechat.js';
import { isToolFailure } from './checkpoint-evidence.js';
import { enforceReadonly } from './sandbox-pin.js';
import { isMainAgent, sessionEvents } from './host-observation.js';
import { redactText } from './cross-session.js';
import { createAssistantView } from './sidechat-stream.js';

// Only trust the identity placed on the invocation by the native Gateway.
// Older gateways that cannot expose an authenticated principal fail closed.
export function ownerActor(invocation) {
	if (invocation?.peer?.principal?.kind !== 'owner')
		throw new Error('SideChat requires an authenticated owner peer');
	return 'owner';
}
export function createNativeSideChat(ctx, runtime, { setSandboxMode, createUserMessage } = {}) {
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
	const targets = new WeakMap();
	const routeOf = (agent) => agent?.model?.current?.() ?? agent?.options;
	function checkTarget(handle) {
		const binding = targets.get(handle);
		const target = binding && main(binding.targetSessionId);
		const route = routeOf(target);
		if (target !== binding?.target || route?.provider !== binding?.provider || route?.model !== binding?.model)
			throw new Error('Selected main session or model changed; reopen SideChat');
	}
	const policy = (handle) => {
		const agent = handle?.agent,
			session = agent?.session;
		return {
			mode: agent?.ctx.get('sandboxPolicy')?.resolve?.({ session })?.mode,
			approval: agent?.ctx.get('approval')?.effectivePolicy?.(session),
		};
	};
	const authorize = (actor, id) => actor === 'owner' && available() && typeof id === 'string' && Boolean(main(id));
	const adapter = {
		authorize,
		hasRecentError: (actor, id) => authorize(actor, id) && sessionEvents(main(id).session).slice(-12).some(isToolFailure),
		context: async (actor, id) => (authorize(actor, id) ? runtime.statusFor(main(id)).context : null),
		list: async (actor) =>
			actor === 'owner' && available()
				? runtime.mainAgents().map((agent) => {
						const status = runtime.statusFor(agent);
						return {
							id: agent.session.id,
							preset: status.preset,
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
		async create({ id, targetSessionId }) {
			if (!available()) throw new Error('SideChat native adapter unavailable');
			const target = main(targetSessionId),
				cwd = target?.session.header?.cwd,
				selection = routeOf(target);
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
				targets.set(handle, { targetSessionId, target, provider: selection.provider, model: selection.model });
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
				await agent.followup(
					createUserMessage({ content: [{ type: 'text', text: message }], source: { kind: 'user' } }),
				);
				await agent.whenIdle();
				// Replay any completed events that arrived before the listener was attached.
				const events = sessionEvents(session);
				for (const event of events) receive(session, event);
				const end = events.findLast((event) => event.type === 'turn/end' && event.seq > first);
				if (['error', 'blocked', 'aborted'].includes(end?.data?.reason?.kind))
					throw new Error('Native SideChat turn did not complete');
			} finally {
				view.finish();
				if (typeof stopStream === 'function') stopStream();
				if (typeof unlisten === 'function') unlisten();
			}
		},
		dispose: (handle) => handle.dispose(),
	};
	const manager = createSideChatManager(adapter);
	let timer = null;
	const start = () => {
		if (timer) return;
		timer = setInterval(() => void manager.sweep().catch(() => {}), 60_000);
		timer.unref?.();
	};
	const check = (invocation) => {
		const actor = ownerActor(invocation);
		if (!available()) throw new Error('SideChat unavailable');
		return actor;
	};
	return {
		available,
		list: (invocation) => manager.list(check(invocation)),
		ask: (invocation, request) => {
			const actor = check(invocation);
			start();
			return manager.ask(actor, request);
		},
		poll: (invocation, request) => manager.poll(check(invocation), request?.sideSessionId),
		close: (invocation, request) => manager.close(ownerActor(invocation), request?.sideSessionId),
		async dispose() {
			if (timer) clearInterval(timer);
			timer = null;
			await manager.dispose();
		},
	};
}
