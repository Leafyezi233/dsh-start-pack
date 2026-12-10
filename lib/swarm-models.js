import { valueOf } from './compaction-gate.js';
import { redactText } from './text-redaction.js';

const slots = new Map([
	['subagent_scout', 'scoutModel'],
	['subagent_explore', 'scoutModel'],
	['subagent_coder', 'workerModel'],
	['subagent_worker', 'workerModel'],
]);
const clean = (value) => (typeof value === 'string' ? value.trim() : '');
export function modelSlot(config, tool) {
	const key = slots.get(tool);
	return key ? clean(valueOf(config?.[key], '')) : '';
}
export function routeParts(slot) {
	const split = slot.indexOf('/');
	if (split < 0) return { model: slot };
	const provider = slot.slice(0, split),
		model = slot.slice(split + 1);
	return provider && model ? { provider, model } : null;
}

// Cordis resolves the native tool's config in the PowerPack preset's composition.
// Native agentOptions are the supported child defaults; tools/execute arguments are frozen.
export function nativeModelConfig(config, swarm, fields) {
	const slot = modelSlot(swarm, config.toolName);
	if (!slot || !fields?.agentOptions || config.provider !== 'spawn') return config;
	const route = routeParts(slot);
	// Even a malformed default must not hide an otherwise valid native explicit override.
	return {
		...config,
		...(route && { agentOptions: { ...config.agentOptions, ...route } }),
		...(fields.modelSelection
			? { modelSelection: true }
			: fields.modelSelectionSettings
				? { modelSelectionSettings: true }
				: {}),
	};
}
export function requestedRoute(slot, args, parent) {
	if (!slot) return null;
	if (clean(args?.model)) return { source: 'explicit', provider: args.provider, model: args.model };
	// Partial inputs stay untouched for native validation. An effort-only request
	// on older hosts still uses the role default and must not skip its safety checks.
	const route = routeParts(slot);
	return { source: 'role-default', provider: route?.provider ?? parent?.provider, model: route?.model };
}
const display = (s) => redactText(s, 160);
export function routeLabel(route) {
	return route?.provider && route?.model ? display(route.provider) + '/' + display(route.model) : 'unknown';
}
export async function checkDefault(route, llm, signal, allowedRoutes) {
	if (route?.source !== 'role-default') return;
	signal?.throwIfAborted();
	const blocked = (reason) =>
		new Error(
			'PowerPack: ' +
				routeLabel(route) +
				': ' +
				reason +
				'; not dispatched; no automatic parent-model retry. Correct/clear the role default or explicitly choose an allowed route.',
		);
	if (!route.provider || !route.model) throw blocked('invalid role default or unknown parent provider');
	if (
		Array.isArray(allowedRoutes) &&
		!allowedRoutes.some((r) => r.provider === route.provider && r.model === route.model)
	)
		throw blocked('route excluded by this Session’s model-selection policy');
	if (typeof llm?.listModels !== 'function' || typeof llm?.resolveCallConfig !== 'function')
		throw blocked('model catalog or route resolution unavailable');
	try {
		const models = await llm.listModels(route.provider);
		signal?.throwIfAborted();
		if (!models.some(({ id }) => id === route.model)) throw new Error('unlisted');
		// The native delegation tool resolves this exact route before spawning; do not query it twice.
	} catch {
		signal?.throwIfAborted();
		throw blocked('route not advertised or could not be resolved');
	}
}
// Stock tools may throw or return a failed tool result, depending on the host. Preserve
// their reason, and never present a requested default as a successfully selected route.
export function nativeDefaultFailure(route, reason) {
	const detail = display(reason || 'native delegation rejected the request');
	return new Error('PowerPack: requested ' + routeLabel(route) +
		'; actual child route unknown; no automatic parent-model retry. ' + detail);
}
export function verifyChildRoute(expected, actual) {
	if (!expected) return;
	if (!actual || actual.provider !== expected.provider || actual.model !== expected.model)
		throw new Error(
			'PowerPack: child route ' +
				routeLabel(actual) +
				' does not match ' +
				expected.source +
				' ' +
				routeLabel(expected) +
				'; stopped before the first model call. Reopen/reload the PowerPack preset or choose an explicit allowed route.',
		);
	return { source: expected.source, provider: display(actual.provider), model: display(actual.model) };
}
