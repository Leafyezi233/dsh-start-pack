export const SCENARIO_PRESETS = Object.freeze({
	'pp-chat': Object.freeze({ mode: 'chat', transport: 'native', permission: 'read-only', swarmTier: 'none', strictAudit: false, deprecated: false }),
	'pp-build': Object.freeze({ mode: 'build', transport: 'ptc', permission: 'workspace-write', swarmTier: 'none', strictAudit: false, deprecated: false }),
	'pp-review': Object.freeze({ mode: 'review', transport: 'ptc', permission: 'read-only', swarmTier: 'none', strictAudit: false, deprecated: false }),
	'pp-architect': Object.freeze({ mode: 'architect', transport: 'ptc', permission: 'read-only', swarmTier: 'none', strictAudit: false, deprecated: false }),
	'pp-self-audit': Object.freeze({ mode: 'build', transport: 'native', permission: 'workspace-write', swarmTier: 'none', strictAudit: true, deprecated: false }),
	'pp-batch': Object.freeze({ mode: 'build', transport: 'ptc', permission: 'workspace-batch', swarmTier: 'none', strictAudit: false, deprecated: false }),
	'pp-brief': Object.freeze({ mode: 'build', transport: 'native', permission: 'workspace-write', swarmTier: 'none', strictAudit: false, minimalContext: true, deprecated: false }),
	'pp-swarm-scout': Object.freeze({ mode: 'swarm', transport: 'ptc', permission: 'readonly-batch', swarmTier: 'scout', strictAudit: false, deprecated: false }),
	'pp-swarm-lite': Object.freeze({ mode: 'swarm', transport: 'ptc', permission: 'workspace-write', swarmTier: 'lite', strictAudit: false, deprecated: false }),
	'pp-swarm-full': Object.freeze({ mode: 'swarm', transport: 'ptc', permission: 'workspace-write', swarmTier: 'full', strictAudit: true, deprecated: false }),
	'pp-swarm-auto': Object.freeze({ mode: 'swarm', transport: 'ptc', permission: 'workspace-batch', swarmTier: 'auto', strictAudit: true, deprecated: false }),
	'pp-dot': Object.freeze({ mode: 'dot', transport: 'native', permission: 'workspace-write', swarmTier: 'lite', strictAudit: true, deprecated: false }),
	'pp-delegate': Object.freeze({ mode: 'swarm', transport: 'ptc', permission: 'workspace-write', swarmTier: 'lite', strictAudit: false, deprecated: true, replacement: 'pp-swarm-lite' }),
});

export function describePreset(preset) {
	const meta = SCENARIO_PRESETS[preset];
	return meta ? { preset, ...meta } : null;
}

export function resolveScenarioPreset({
	mode = 'chat',
	writeAccess = 'read-only',
	swarmTier = 'none',
	strictAudit = false,
	minimalContext = false,
} = {}) {
	if (mode === 'dot') return describePreset('pp-dot');
	if (mode === 'review') return describePreset('pp-review');
	if (mode === 'architect') return describePreset('pp-architect');
	if (mode === 'swarm' || swarmTier !== 'none') {
		if (swarmTier === 'scout' || writeAccess === 'read-only' || writeAccess === 'readonly-batch') {
			return describePreset('pp-swarm-scout');
		}
		if (swarmTier === 'auto' || writeAccess === 'workspace-batch') {
			return describePreset('pp-swarm-auto');
		}
		if (swarmTier === 'full' || strictAudit) {
			return describePreset('pp-swarm-full');
		}
		return describePreset('pp-swarm-lite');
	}
	if (mode === 'chat' && writeAccess === 'read-only') return describePreset('pp-chat');
	if (writeAccess === 'workspace-batch') return describePreset('pp-batch');
	if (strictAudit) return describePreset('pp-self-audit');
	if (minimalContext) return describePreset('pp-brief');
	return describePreset('pp-build');
}
