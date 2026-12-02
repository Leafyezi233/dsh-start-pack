import { READONLY_PRESETS } from './guardrails.js';
export function effectivePreset(agent) {
	return agent?.ctx?.get?.('agentPresets')?.composedPreset?.(agent.ctx) ?? agent?.session?.header?.agentPreset;
}
export function enforceReadonly(agent, setSandboxMode, { approvalNever = false } = {}) {
	const session = agent?.session,
		policy = agent?.ctx?.get?.('sandboxPolicy');
	if (
		!session ||
		typeof policy?.resolve !== 'function' ||
		typeof policy?.overrideOf !== 'function' ||
		typeof setSandboxMode !== 'function'
	)
		throw new Error('Powerpack cannot start a read-only child without sandboxPolicy');
	if (approvalNever) {
		const permissions = agent.ctx.get('permissionPresets'),
			approval = agent.ctx.get('approval');
		if (typeof permissions?.set !== 'function' || typeof approval?.effectivePolicy !== 'function')
			throw new Error('Powerpack cannot prove approval policy');
		permissions.set(session, 'readonly-batch');
		if (approval.effectivePolicy(session) !== 'never') throw new Error('Powerpack could not pin approval never');
	}
	if (policy.overrideOf(session) !== 'read-only') setSandboxMode(session, 'read-only');
	if (policy.resolve({ session }).mode !== 'read-only')
		throw new Error('Powerpack could not apply the read-only child sandbox');
}
export function isReadonlyAgent(agent) {
	return (
		READONLY_PRESETS.has(effectivePreset(agent)) ||
		Boolean(agent?.session?.header?.sidecarOf || agent?.session?.id?.startsWith('sidechat:'))
	);
}
