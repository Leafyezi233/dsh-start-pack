// DSH 0.2.0/0.2.1 couple native per-session selection to registration of
// list_subagent_models. Two selectable role tools in one agent would otherwise
// register the same discovery name and crash the host. Keep the stock role tool,
// session policy, activation and disposal, but share just that discovery name.
import { createRequire } from 'node:module';
export const name = 'powerpack-model-delegate';
export const inject = ['tools', 'subagents', 'systemPrompt', 'sessionProjections', 'agents', 'ppRuntime'];
export async function apply(ctx, raw) {
	const requireHost = createRequire(ctx.get('profileContext')?.installAnchor ?? import.meta.url);
	const native = requireHost('@deepseek-ai/dsh-tool-subagent');
	const effective = () => ctx.get('ppRuntime').modelConfig(raw, native.Config.dict);
	const config = native.Config(effective());
	// Read user-owned defaults per dispatch. In-flight calls retain their immutable
	// expected route and are checked at child creation if a setting raced dispatch.
	const base = raw.agentOptions;
	Object.defineProperty(config, 'agentOptions', { get: () => effective().agentOptions ?? base });
	if (!config.modelSelectionSettings || !ctx.get('subagentModelSelection')) {
		if (config.modelSelectionSettings) config.modelSelectionSettings = false;
		return native.apply(ctx, config);
	}
	const { scopeOf, scopeChainOf } = requireHost('@deepseek-ai/dsh-scope');
	const owner = scopeOf(ctx);
	if (!owner) throw new Error('PowerPack legacy model selection requires a preset scope');
	const members = new Map();
	let closing = false;
	function remove(agent) {
		const fiber = members.get(agent);
		if (!fiber) return;
		members.delete(agent);
		return fiber.dispose();
	}
	function install(agent) {
		if (closing || !scopeChainOf(scopeOf(agent.ctx)).includes(owner) || members.has(agent)) return;
		members.set(agent, null); // registration synchronously emits tools/change
		try {
			const fiber = agent.ctx.inject(inject, async (scope) => {
				const tools = scope.tools;
				const scoped = scope.isolate('tools');
				scoped.provide('tools', {
					get: (...args) => tools.get(...args),
					register(def) {
						if (def.name === 'list_subagent_models' && tools.get(def.name, agent)) return () => {};
						return tools.register(def);
					},
				});
				await native.apply(scoped, config, agent.session);
			});
			members.set(agent, fiber);
			return fiber;
		} catch (error) {
			members.delete(agent);
			throw error;
		}
	}
	function reconcile() {
		for (const a of ctx.agents.list()) {
			if (scopeChainOf(scopeOf(a.ctx)).includes(owner)) install(a);
			else void remove(a);
		}
	}
	ctx.on('agent/created', async ({ agent }) => {
		await install(agent);
	});
	ctx.on('agent/disposed', ({ agent }) => remove(agent));
	ctx.on('tools/change', reconcile);
	ctx.effect(() => () => {
		closing = true;
		return Promise.all([...members.keys()].map(remove));
	});
	reconcile();
}
