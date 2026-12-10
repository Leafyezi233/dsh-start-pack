import { modelSlot } from './swarm-models.js';
import { valueOf } from './compaction-gate.js';
export const DEFAULT_FEATURES = Object.freeze({
	memory: true,
	projectInstructions: true,
	crossSession: true,
	sideChat: true,
	allowLegacyLocalSideChat: false,
	imagePayloadRecovery: true,
	webTools: true,
	planning: true,
	todo: true,
	slashCommands: true,
	promptDriftMonitor: true,
});
const FEATURES = new Map([
	['@deepseek-ai/dsh-tool-web', 'webTools'],
	['@deepseek-ai/dsh-plan-mode', 'planning'],
	['@deepseek-ai/dsh-tool-todo', 'todo'],
	['@local/dsh-powerpack/session-recall', 'crossSession'],
	['@local/dsh-powerpack/swarm-tools', 'swarm'],
]);
export function enabled(config, key) {
	const fallback = Object.hasOwn(DEFAULT_FEATURES, key) ? DEFAULT_FEATURES[key] : true;
	return valueOf(config?.[key], fallback) === true;
}
export function applyFeaturePolicy(rows, features = {}, swarm = {}, preset) {
	return rows.map((row) => {
		if (!row || typeof row !== 'object') return row;
		if (row.name === '@deepseek-ai/dsh-tool-subagent' && preset?.startsWith('pp-') &&
			modelSlot(swarm, row.id?.replace(/^tool-/, '').replaceAll('-', '_')))
			return { ...row, name: '@local/dsh-powerpack/swarm-model-tool' };
		const flag = FEATURES.get(row.name);
		if (
			(flag === 'swarm' && !enabled(swarm, 'enabled')) ||
			(flag && flag !== 'swarm' && !enabled(features, flag)) ||
			(row.id === 'planning' && !enabled(features, 'planning'))
		)
			return { ...row, disabled: true };
		if (
			row.id === 'delegation' &&
			(preset === 'pp-dot' || preset?.startsWith('pp-swarm-')) &&
			!enabled(swarm, 'enabled')
		)
			return { ...row, disabled: true };
		if (row.name === '@local/dsh-powerpack/runtime-tools') {
			const config = {
				...row.config,
				recall: Boolean(row.config?.recall && enabled(features, 'crossSession')),
				board: Boolean(row.config?.board && enabled(swarm, 'enabled')),
				ops: Boolean(row.config?.ops && (!row.config?.board || enabled(swarm, 'enabled'))),
				childBoard: Boolean(row.config?.childBoard),
			};
			return { ...row, config, disabled: row.disabled || !Object.values(config).some((v) => v === true) };
		}
		if (row.name === '@deepseek-ai/dsh-agent-instructions') {
			const keep = (file) =>
				/(^|[\\/])MEMORY(?:\.local)?\.md$/i.test(file)
					? enabled(features, 'memory')
					: enabled(features, 'projectInstructions');
			const config = { ...row.config };
			for (const field of ['instructionFileCandidates', 'localInstructionFileCandidates'])
				if (Array.isArray(config[field])) config[field] = config[field].filter(keep);
			return {
				...row,
				disabled: row.disabled || (!enabled(features, 'memory') && !enabled(features, 'projectInstructions')),
				config,
			};
		}
		if (row.group && Array.isArray(row.config))
			return { ...row, config: applyFeaturePolicy(row.config, features, swarm, preset) };
		return row;
	});
}
