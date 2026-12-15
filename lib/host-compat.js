import { createRequire } from 'node:module';

export function createNativeSelector(load) {
	const nativeRoots = new WeakSet();
	return async function selectNative(agent) {
		if (nativeRoots.has(agent)) return;
		const tools = agent.ctx.get('tools');
		if (typeof tools?.presentAs === 'function' && typeof tools?.modeFor === 'function') {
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
		if (typeof tools.setRoot !== 'function') throw new Error('Native tool presentation unavailable');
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
		if (typeof current === 'object' && current.code === 'INCOMPATIBLE_DOT_ARCHIVE') return true;
		const message = typeof current === 'string' ? current : String(current?.message ?? '');
		// Recognize the known archive failure only, not arbitrary 'expected turn' errors.
		if (message.replace(/\s+/gu, ' ').includes(incompatibleDotArchiveMessage)) return true;
		current = typeof current === 'object' ? current.cause : undefined;
	}
	return false;
}

// A DSH 0.3 registration is thenable. Its resolved handle owns the synchronous
// projection reader; do not publish the reader until registration succeeds.
// Older registries had only a disposer and a keyed reader.
export function registerProjection(ctx, definition, ready = () => {}) {
	let reader;
	ctx.inject?.(['sessionProjections'], async scope => {
		const registry = scope.sessionProjections;
		if (typeof registry?.register !== 'function') return;
		try {
			const result = registry.register(definition);
			const handle = typeof result?.then === 'function' ? await result : result;
			const read = typeof handle?.stateOf === 'function'
				? session => handle.stateOf(session)
				: session => registry.stateOf(session, definition.key);
			scope.effect?.(() => () => {
				if (reader === read) {
					reader = undefined;
					ready(false);
				}
			});
			reader = read;
			ready(true);
		} catch (error) {
			ready(false);
			ctx.logger?.warn('Powerpack projection unavailable: ' + definition.key, error);
		}
	});
	return session => reader?.(session);
}
