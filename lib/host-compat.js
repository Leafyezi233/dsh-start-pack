import { createRequire } from 'node:module';

export function inspectHostCapabilities(ctx, agent) {
	const effectiveCtx = agent?.ctx ?? ctx;
	const tools = effectiveCtx?.get?.('tools');
	let nativePresentation = 'unavailable';
	if (typeof tools?.presentAs === 'function' && typeof tools?.modeFor === 'function') nativePresentation = 'presentAs';
	else if (typeof tools?.setExecutor === 'function') nativePresentation = 'setExecutor';
	else if (typeof tools?.getAll === 'function' && typeof tools?.setRoot === 'function') nativePresentation = 'setRoot';
	return {
		nativePresentation,
		legacySubagentBackgroundMode: hasLegacySubagentBackgroundMode(effectiveCtx),
		hasSandboxPolicy: typeof effectiveCtx?.get?.('sandboxPolicy')?.resolve === 'function',
		hasApprovalPolicy: typeof effectiveCtx?.get?.('approval')?.effectivePolicy === 'function',
	};
}

export function createNativeSelector(load) {
	const nativeRoots = new WeakSet();
	return async function selectNative(agent) {
		if (nativeRoots.has(agent)) return;
		const tools = agent.ctx.get('tools');
		if (typeof tools?.presentAs === 'function') {
			if (tools.modeFor(agent) !== 'native') {
				tools.presentAs('native');
				nativeRoots.add(agent);
			}
			return;
		}
		if (typeof tools?.setExecutor === 'function') {
			const { NativeToolExecutor } = await load('@deepseek-ai/dsh-tool-executor-native');
			if (!nativeRoots.has(agent)) {
				agent.ctx.effect(() => agent.ctx.get('tools').setExecutor(new NativeToolExecutor(agent.ctx)), 'powerpack: scoped native executor');
				nativeRoots.add(agent);
			}
			return;
		}
		if (typeof tools?.getAll !== 'function') throw new Error('Native tool presentation unavailable');
		if (!tools.getAll(agent).some(({ name }) => name === 'run_code')) return;
		const { NativeToolRegistry } = await load('@deepseek-ai/dsh-tool-registry-native');
		if (!nativeRoots.has(agent)) {
			tools.setRoot(new NativeToolRegistry());
			nativeRoots.add(agent);
		}
	};
}

export function hasLegacySubagentBackgroundMode(ctx) {
	try {
		const requireHost = createRequire(ctx?.get?.('profileContext')?.installAnchor ?? import.meta.url);
		const { Config } = requireHost('@deepseek-ai/dsh-tool-subagent');
		return Boolean(Config?.dict && Object.hasOwn(Config.dict, 'backgroundMode'));
	} catch { return false; }
}

export const incompatibleDotArchiveMessage = 'turn/start does not open the expected turn';
export function isIncompatibleDotArchiveError(error) {
	const seen = new Set();
	for (let current = error, depth = 0; current && depth < 4 && !seen.has(current); depth++) {
		seen.add(current);
		if (typeof current === 'object' && current?.code === 'INCOMPATIBLE_DOT_ARCHIVE') return true;
		const message = typeof current === 'string' ? current : String(current?.message ?? '');
		if (message.includes(incompatibleDotArchiveMessage) || /turn\/start\b[\s\S]*\bexpected turn\b/iu.test(message))
			return true;
		current = typeof current === 'object' ? current?.cause : undefined;
	}
	return false;
}
