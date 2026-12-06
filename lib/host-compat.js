import { createRequire } from 'node:module';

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
	return String(error?.message).includes(incompatibleDotArchiveMessage);
}
