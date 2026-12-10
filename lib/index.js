import { probeSearch } from './search-probe.js';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import z from '@deepseek-ai/schemastery';
import {
	DEFAULT_COMPACTION,
	applyCompactionPolicy,
	compactionStatus,
	resolveCompaction,
	currentCompaction,
	valueOf,
} from './compaction-gate.js';
import { DEFAULT_FEATURES, applyFeaturePolicy } from './feature-gate.js';
import { DEFAULT_GUARDRAILS } from './guardrails.js';
import { DEFAULT_SWARM } from './swarm-runtime.js';
import { checkDefault, modelSlot, nativeDefaultFailure, requestedRoute, verifyChildRoute } from './swarm-models.js';
import { redactText } from './text-redaction.js';
import { installAudit } from './audit.js';
import { installImagePayloadGuard } from './image-payload-guard.js';
import { effectivePreset, enforceReadonly, isReadonlyAgent } from './sandbox-pin.js';
import { createRuntime } from './runtime.js';
import { installCommands } from './commands.js';
import { createNativeSelector } from './host-compat.js';
import { createNativeDot } from './dot-concierge.js';
import { modelRouteOf, sessionEvents } from './host-observation.js';
import { createNativeSideChat } from './sidechat-host.js';
import { createChatHandoff } from './chat-handoff.js';
import { installWriteIntents } from './write-intents.js';
import { installSwarmProjection } from './swarm-projection.js';
export const name = 'powerpack';
const schema = (defaults, overrides = {}) =>
	z
		.object(
			Object.fromEntries(
				Object.entries(defaults).map(([k, v]) => [
					k,
					(overrides[k] ?? (typeof v === 'boolean' ? z.boolean() : typeof v === 'number' ? z.number() : z.string()))
						.default(v)
						.volatile(),
				]),
			),
		)
		.default({});
export const Config = z.object({
	defaultNewSessionMode: z.union(['chat', 'work', 'remember']).default('chat').volatile(),
	headerWatermarkHud: z.union(['warn-only', 'always', 'off']).default('warn-only').volatile(),
	pinExploreSubagentReadonly: z.boolean().default(true).volatile(),
	auditRingSize: z.number().min(1).max(1000).step(1).default(200).volatile(),
	compaction: schema(DEFAULT_COMPACTION, { keepRecentImagesOnSwitch: z.number().min(0).max(20).step(1) }),
	features: schema(DEFAULT_FEATURES),
	guardrails: schema(DEFAULT_GUARDRAILS),
	swarm: schema(DEFAULT_SWARM),
	checkpointDirectory: z.string().default('').volatile(),
});
export function registerRemote(ctx, { Remote, TypertRemoteService }, snapshot, sidechat, dot, chatHandoff) {
	const initializers = [];
	class PowerpackRemote extends TypertRemoteService {
		constructor() {
			super(ctx, 'powerpack');
			for (const initialize of initializers) initialize.call(this);
		}
		status(request) {
			return snapshot(this.ctx?.invocation, request);
		}
		dotSession(request) {
			if (!dot) throw new Error('Dot unavailable');
			return dot.remote(this.ctx?.invocation, request);
		}
		chatHandoff(request) {
			return chatHandoff(this.ctx?.invocation, request);
		}
		sidechatSessions() {
			return sidechat.list(this.ctx?.invocation);
		}
		sidechatModels() {
			return sidechat.models(this.ctx?.invocation);
		}
		sidechatAsk(request) {
			return sidechat.ask(this.ctx?.invocation, request);
		}
		sidechatResolve(request) {
			return sidechat.resolve(this.ctx?.invocation, request);
		}
		sidechatReset(request) {
			return sidechat.reset(this.ctx?.invocation, request);
		}
		sidechatStop(request) {
			return sidechat.stop(this.ctx?.invocation, request);
		}
		sidechatPoll(request) {
			return sidechat.poll(this.ctx?.invocation, request);
		}
		sidechatClose(request) {
			return sidechat.close(this.ctx?.invocation, request);
		}
	}
	for (const method of [
		'status',
		'dotSession',
		'chatHandoff',
		'sidechatSessions',
		'sidechatModels',
		'sidechatAsk',
		'sidechatResolve',
		'sidechatReset',
		'sidechatStop',
		'sidechatPoll',
		'sidechatClose',
	])
		Remote(method)(PowerpackRemote.prototype[method], {
			kind: 'method',
			name: method,
			addInitializer: (fn) => initializers.push(fn),
		});
	return new PowerpackRemote();
}
export async function apply(ctx, config) {
	const requireHost = createRequire(ctx.get('profileContext')?.installAnchor ?? import.meta.url);
	const load = async (name) => import(pathToFileURL(requireHost.resolve(name)).href);
	const [{ setSandboxMode }, protocol] = await Promise.all([
		load('@deepseek-ai/dsh-sandbox-policy'),
		load('@deepseek-ai/dsh-typert-protocol'),
	]);
	const [promptApi, llmApi] = await Promise.all(
		['@deepseek-ai/dsh-system-prompt', '@deepseek-ai/dsh-llm'].map((name) => load(name).catch(() => null)),
	);
	const renderPrompt = promptApi?.renderPrompt;
	const pinExplore = () => valueOf(config.pinExploreSubagentReadonly, true);
	const chatPins = new WeakMap();
	function pinChat(agent) {
		const { session } = agent;
		const policy = agent.ctx.get('sandboxPolicy');
		const canRestoreWrite = !chatPins.has(agent) && policy?.resolve?.({ session })?.mode === 'workspace-write';
		enforceReadonly(agent, setSandboxMode);
		if (canRestoreWrite) chatPins.set(agent, sessionEvents(session).length);
	}
	const selectNative = createNativeSelector(load);
	const dot = await createNativeDot(ctx, {
		createUserMessage: llmApi?.createUserMessage,
		RemoteError: protocol.RemoteError,
		allowLegacy: () => valueOf(config.features?.allowLegacyLocalSideChat, false),
	});
	const runtime = createRuntime(ctx, config, { selectNative, dot });
	const modelWarnings = new WeakMap();
	function noteRouteFailure(agent, error) {
		const reason = redactText(error?.message ?? 'Model selection unavailable', 500);
		if (agent && modelWarnings.get(agent) !== reason) {
			modelWarnings.set(agent, reason);
			ctx.logger?.warn?.(reason);
		}
	}
	function modelSettings() {
		return { scoutModel: modelSlot(config.swarm, 'subagent_scout'), workerModel: modelSlot(config.swarm, 'subagent_coder') };
	}
	const strictCoding = (agent) =>
		['pp-self-audit', 'pp-dot'].includes(effectivePreset(agent)) &&
		valueOf(config.guardrails?.selfAuditMode, 'strict') === 'strict' &&
		agent.ctx.get('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode !== 'read-only';
	const invocation = new AsyncLocalStorage();
	const audit = installAudit(ctx, z, () => valueOf(config.auditRingSize, 200), runtime);
	const sidechat = createNativeSideChat(ctx, runtime, {
		setSandboxMode,
		createUserMessage: llmApi?.createUserMessage,
		allowLegacy: () => runtime.feature('allowLegacyLocalSideChat'),
	});
	ctx.provide('ppRuntime', runtime);
	installSwarmProjection(ctx, runtime);
	installImagePayloadGuard(ctx, config, runtime.audit);
	installWriteIntents(ctx, runtime);
	if (typeof llmApi?.createUserMessage === 'function') {
		try {
			ctx.on('agent/turn-stopping', (input) => runtime.turnStopping(input, llmApi.createUserMessage));
			runtime.setCapability('finalAuditGate', true);
		} catch {
			runtime.setCapability('finalAuditGate', false);
		}
	}
	try {
		ctx.on(
			'agent/pre-step',
			async (input, next) => {
				if (input?.agent) {
					const { agent } = input;
					if (!agent.session.header?.parentSession && (effectivePreset(agent) === 'pp-dot') !== dot.owns(agent))
						return { kind: 'reject' };
					if (effectivePreset(agent) === 'pp-chat') pinChat(agent);
					runtime.liveFeatures(agent);
					if (strictCoding(input.agent)) await selectNative(input.agent);
				}
				return next();
			},
			{ prepend: true },
		);
	} catch {
		/* composition-time and execution-time guards remain */
	}
	// Native monotonic guards cover direct tools and bridged PTC bindings.
	ctx.inject(['tools'], (scope) => {
		if (typeof scope.tools?.guard === 'function') {
			scope.tools.guard((exec) => {
				const id = exec.agent?.session?.id,
					preset = effectivePreset(exec.agent);
				if (id && (runtime.isManaged(id) || preset?.startsWith('pp-'))) return runtime.guard(exec, preset);
			});
			runtime.setCapability('nativeToolGuard', true);
		}
	});
	ctx.on('tools/execute', async (exec, next) => {
		const id = exec.agent?.session?.id,
			preset = effectivePreset(exec.agent);
		if (!runtime.capability('nativeToolGuard') && id && (runtime.isManaged(id) || preset?.startsWith('pp-'))) {
			const denied = runtime.guard(exec, preset);
			if (denied) throw new Error(denied);
		}
		const spawn = runtime.reserveSpawn(exec);
		try {
			runtime.beforeTool(exec);
			if (exec.name === 'compress' && runtime.isManaged(id)) await runtime.observation.beforeTool(exec);
			if (exec.name === 'run_code') {
				const done = runtime.beginProgram(exec.agent);
				try {
					return await next();
				} finally {
					done?.();
				}
			}
			if (!spawn) return next();
			if (preset?.startsWith('pp-')) {
				const slot = modelSlot(config.swarm, exec.name);
				if (slot) {
					spawn.modelRoute = requestedRoute(slot, exec.arguments, modelRouteOf(exec.agent));
					if (spawn.modelRoute?.source === 'role-default') {
						try {
							const allowed = exec.agent.ctx.get('sessionProjections')?.stateOf(exec.agent.session, 'subagentModelSelectionPolicy');
							await checkDefault(spawn.modelRoute, exec.agent.ctx.get('llm'), exec.signal, allowed);
						} catch (error) {
							exec.signal?.throwIfAborted();
							const failure = typeof error?.message === 'string' && error.message.startsWith('PowerPack:') ? error :
								new Error('PowerPack: cannot verify the role default against the Session policy; not dispatched; no automatic retry.');
							noteRouteFailure(exec.agent, failure);
							throw failure;
						}
					}
				}
			}
			if (spawn.modelRoute?.source !== 'role-default') return await invocation.run(spawn, next);
			const nativeFailure = (reason) => {
				const failure = nativeDefaultFailure(spawn.modelRoute, reason);
				noteRouteFailure(exec.agent, failure);
				return failure;
			};
			let outcome;
			try {
				outcome = await invocation.run(spawn, next);
			} catch (error) {
				exec.signal?.throwIfAborted();
				if (spawn.routeReceipt || String(error?.message).includes('PowerPack:')) throw error;
				throw nativeFailure(error?.message);
			}
			if (outcome?.isError && !spawn.routeReceipt && !exec.signal?.aborted) {
				const reason = outcome.content?.find((block) => block.type === 'text')?.text;
				if (!reason?.includes('PowerPack:')) throw nativeFailure(reason);
			}
			return outcome;
		} finally {
			if (spawn) runtime.abandonSpawn(spawn);
		}
	});
	ctx.on('agent/created', async ({ agent }) => {
		const { session } = agent,
			h = session.header ?? {},
			call = invocation.getStore(),
			parent = h.parentSession ? ctx.get('agents')?.get?.(h.parentSession) : null;
		if (h.parentSession && call?.parent === h.parentSession && call.modelRoute) {
			try {
				// Observe only the newborn child's own route, never an application-wide fallback.
				call.routeReceipt = verifyChildRoute(call.modelRoute, agent.model?.current?.() ?? agent.options);
			} catch (error) {
				noteRouteFailure(parent, error);
				throw error;
			}
		}
		let projectedExplore = false;
		try {
			projectedExplore =
				agent.ctx.get('sessionProjections')?.stateOf?.(session, 'powerpackAudit')?.explore === true;
		} catch {
			/* optional projection */
		}
		const explore = (call?.parent === h.parentSession && call?.role === 'scout') || projectedExplore;
		const isChild = Boolean(h.parentSession);
		const approvalNever = Boolean(h.sidecarOf || session.id.startsWith('sidechat:'));
		const readonly =
			approvalNever ||
			isReadonlyAgent(agent) ||
			(isChild &&
				(isReadonlyAgent(parent) ||
					(call?.parent === h.parentSession && (call?.role === 'verifier' || call?.tool === 'subagent_scout')) ||
					(pinExplore() && explore)));
		const preset = effectivePreset(agent);
		if (!isChild && (preset === 'pp-dot') !== dot.allowsCreation(agent))
			throw new Error('Open the bound session from the Dot entry');
		if (!isChild && preset === 'pp-dot') dot.inject(agent);
		if (!isChild && preset === 'pp-chat') pinChat(agent);
		else if (readonly) enforceReadonly(agent, setSandboxMode, { approvalNever });
		else if (
			(effectivePreset(agent)?.startsWith('pp-') && runtime.isScoped(agent)) ||
			(call?.leaseId && call.parent === h.parentSession) ||
			strictCoding(agent)
		)
			await selectNative(agent);
		runtime.created(agent, call, { readonly, approvalNever });
		if (!h.parentSession && runtime.hasWriterLease(session.id)) await selectNative(agent);
	});
	ctx.on('agent-preset/selected', (id) => {
		queueMicrotask(() => {
			const agent = ctx.get('agents')?.get?.(id);
			if (!agent || agent.session.header?.parentSession || id.startsWith('sidechat:')) return;
			if (dot.owns(agent) && effectivePreset(agent) !== 'pp-dot') {
				void agent.ctx
					.get('agentPresets')
					?.select(agent, 'pp-dot')
					.catch((error) => ctx.logger?.warn('Powerpack could not restore the bound Dot preset', error));
				return;
			}
			const readonly = isReadonlyAgent(agent);
			runtime.presetSelected(agent, readonly);
			try {
				if (effectivePreset(agent) === 'pp-chat') pinChat(agent);
				else if (readonly) enforceReadonly(agent, setSandboxMode);
				else if (chatPins.has(agent)) {
					const afterPin = chatPins.get(agent);
					chatPins.delete(agent);
					const changed = sessionEvents(agent.session)
						.slice(afterPin)
						.some(({ type }) => type === 'permission/preset' || type === 'sandbox/mode');
					if (afterPin > 0 && !changed) setSandboxMode(agent.session, 'workspace-write');
				}
			} catch (error) {
				ctx.logger?.warn('Powerpack read-only activation failed', error);
			}
		});
	});
	ctx.on('agent/disposed', ({ agent }) => runtime.disposed(agent));
	ctx.on('subagent/end', (info) => {
		if (info?.id)
			runtime.ended(
				info.id,
				info.stopReason === 'completed'
					? 'completed'
					: ['cancelled', 'aborted'].includes(info.stopReason)
						? 'cancelled'
						: 'failed',
			);
	});
	// Observe the actual native assembly, without an extra assembly or modifying its output.
	if (typeof renderPrompt === 'function')
		ctx.on(
			'system-prompt/assemble',
			async (assembly, context, next) => {
				const result = await next();
				try {
					const agent = context?.agent;
					if (agent && (runtime.isManaged(agent.session.id) || effectivePreset(agent)?.startsWith('pp-')))
						runtime.observation.observePrompt(agent, renderPrompt(result));
				} catch {
					/* optional monitoring must not alter the native prompt */
				}
				return result;
			},
			{ prepend: true },
		);
	let compaction = 'pending';
	ctx.on(
		'internal/config',
		function (input, next) {
			const resolved = next();
			const entry = (input?.entry ?? this?.entry)?.options;
			if (
				entry?.name !== '@deepseek-ai/dsh-agent-preset' ||
				!Array.isArray(resolved?.plugins) ||
				!(entry.id?.startsWith('preset-pp-') || resolved.id?.startsWith('pp-'))
			)
				return resolved;
			const state = currentCompaction(ctx, compaction);
			return {
				...resolved,
				plugins: applyFeaturePolicy(
					applyCompactionPolicy(resolved.plugins, state, config.compaction),
					config.features,
					config.swarm,
					resolved.id,
				),
			};
		},
		{ global: true },
	);
	compaction = await resolveCompaction(ctx);
	runtime.setCompaction(() => compactionStatus(currentCompaction(ctx, compaction), config.compaction));
	ctx.provide('ppCompactionGate', Object.freeze({ owner: 'powerpack' }));
	let commands = { available: false, dispose() {} };
	ctx.inject(['commands'], (scope) => {
		commands.dispose();
		commands = installCommands(scope, runtime, config.features, {
			createUserMessage: llmApi?.createUserMessage,
		});
	});
	if (typeof ctx.effect === 'function')
		ctx.effect(() => async () => {
			commands.dispose();
			await Promise.all([runtime.dispose(), sidechat.dispose()]);
		});
	async function readLegacyHud(invocation, sessionId) {
		const connection = ctx.get('connection');
		if (
			!connection ||
			typeof connection.createPeer === 'function' ||
			invocation?.peer?.principal != null ||
			!invocation?.peer ||
			!invocation.signal ||
			typeof sessionId !== 'string' ||
			!sessionId ||
			sessionId.length > 256
		)
			return null;
		const agent = runtime.agentOf(sessionId);
		if (!agent || !runtime.mainAgents().includes(agent)) return null;
		// Use the host's session-read path with the original caller and expose only this session's HUD fields.
		const native = await ctx
			.get('typertGateway')
			?.dispatchRpc(
				'session/projections',
				{ args: { request: { sessionId } } },
				invocation.signal,
				invocation.peer,
			);
		if (!native?.ok || native.value == null || runtime.agentOf(sessionId) !== agent || invocation.signal.aborted)
			return null;
		const { context, compaction, activeSubagents, swarm, verification } = runtime.statusFor(agent);
		return {
			id: sessionId,
			context,
			compaction,
			activeSubagents,
			swarm: {
				tasks: swarm.tasks.map(({ id, role, status, writeScopes, verified }) => ({
					id,
					role,
					status,
					writeScopes,
					verified,
				})),
			},
			verification: {
				stopBlocked: verification.stopBlocked,
				pendingEvidence: verification.completionIssue != null,
			},
			imageOffload: runtime.audit.latestImageOffload(sessionId),
		};
	}
	const authorityDomain = createHash('sha256').update(JSON.stringify([
		resolve(process.env.DSH_HOME || resolve(homedir(), '.dsh')),
		ctx.get('profileContext')?.installAnchor?.toString() ?? '',
	])).digest('hex');
	const chatHandoff = createChatHandoff(ctx, runtime, dot);
	registerRemote(
		ctx,
		protocol,
		async (invocation, request) => {
			const skills = ctx.get('skills'),
				snapshot = await skills?.snapshot?.(),
				state = currentCompaction(ctx, compaction);
			const access = sidechat.access(invocation);
			const ownerAccess = dot.access(invocation);
			const chatHandoffScope = ownerAccess.allowed ? chatHandoff.scope(invocation) : null;
			const canReadAll = access.allowed || ownerAccess.allowed;
			const hudSession = canReadAll ? null : await readLegacyHud(invocation, request?.sessionId);
			return {
				compaction: compactionStatus(state, config.compaction),
				search: probeSearch(ctx, config.features),
				skillCount: snapshot?.complete
					? snapshot.skills.filter((skill) => skill.provider === 'powerpack-bundled').length
					: null,
				pinExploreSubagentReadonly: pinExplore(),
				defaultNewSessionMode: valueOf(config.defaultNewSessionMode, 'chat'),
				headerWatermarkHud: valueOf(config.headerWatermarkHud, 'warn-only'),
				verificationMode: valueOf(config.guardrails?.selfAuditMode, 'strict'),
				sideChatAuth: {
					mode: access.mode,
					...(access.allowed && { domain: authorityDomain }),
					legacyOptIn: runtime.feature('allowLegacyLocalSideChat'),
				},
				audit: audit(),
				policyAudit: runtime.audit.snapshot(),
				capabilities: {
					commands: commands.available,
					sideChat: access.allowed && sidechat.available(),
					chatHandoff: ownerAccess.allowed,
					contextTelemetry: runtime.hasTelemetry(),
					promptDrift: typeof renderPrompt === 'function',
					nativeToolGuard: runtime.capability('nativeToolGuard'),
					runtimeTools: runtime.capability('runtimeTools'),
					swarmProjection: runtime.capability('swarmProjection'),
					finalAuditGate: runtime.capability('finalAuditGate'),
					liveToolMask: runtime.capability('liveToolMask'),
				},
				...(ownerAccess.allowed && { dotDelivery: dot.deliveryState() }),
				...(chatHandoffScope && { chatHandoffScope }),
				...(hudSession && { hudSession }),
				...(canReadAll
					? {
							swarmModelDefaults: modelSettings(),
							sessions: runtime.mainAgents().map((agent) => ({
								...(modelWarnings.has(agent) && { lastSwarmModelWarning: modelWarnings.get(agent) }),
								id: agent.session.id,
								...runtime.statusFor(agent),
								imageOffload: runtime.audit.latestImageOffload(agent.session.id),
							})),
						}
					: {}),
			};
		},
		sidechat,
		dot,
		chatHandoff,
	);
}
