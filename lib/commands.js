import { currentGit, formatResumeBrief, sessionRecall } from './cross-session.js';
import { syncMemory } from './memory-sync.js';
import { enabled } from './feature-gate.js';
export function installCommands(ctx, runtime, features = {}, { createUserMessage } = {}) {
	const commands = ctx.get?.('commands') ?? ctx.commands;
	if (typeof commands?.register !== 'function') return { available: false, dispose() {} };
	const disposers = [];
	const register = (name, description, fn) => {
		const dispose = commands.register({
			name,
			description,
			async handler({ agent, rawInput }) {
				if (!enabled(features, 'slashCommands') || !agent?.session)
					return { kind: 'error', text: 'Powerpack command unavailable' };
				try {
					return { kind: 'success', text: await fn(agent, String(rawInput ?? '').trim()) };
				} catch {
					return {
						kind: 'error',
						text: 'Powerpack command could not complete; check feature and host availability.',
					};
				}
			},
		});
		if (typeof dispose === 'function') disposers.push(dispose);
	};
	try {
		register('pp-status', 'Powerpack status and context watermark', async (agent) =>
			JSON.stringify(runtime.statusFor(agent), null, 2),
		);
		register('pp-swarm', 'Current swarm task board', async (agent) =>
			JSON.stringify(runtime.swarm.snapshotFor(agent.session.id), null, 2),
		);
		register('pp-audit', 'Current session audit events', async (agent) =>
			JSON.stringify(
				runtime.auditFor?.(agent.session.id, 20) ?? runtime.audit.forSession(agent.session.id, 20),
				null,
				2,
			),
		);
		register(
			'pp-handoff',
			'Save a project handoff; optional --memory for ignored MEMORY.local.md',
			async (agent, input) => {
				if (!enabled(features, 'crossSession')) throw new Error('crossSession disabled');
				if (input && input !== '--memory') throw new Error('Unknown handoff option');
				await runtime.checkpoint(agent);
				if (input === '--memory') {
					try {
						await syncMemory(agent, runtime);
						return 'Project checkpoint saved; MEMORY.local.md updated.';
					} catch (error) {
						return (
							'Project checkpoint saved; local memory sync refused: ' +
							String(error?.message ?? 'unavailable').slice(0, 160)
						);
					}
				}
				return 'Project checkpoint saved.';
			},
		);
		register('pp-resume', 'List checkpoints or resume by 1-based index or id', async (agent, input) => {
			if (!enabled(features, 'crossSession')) throw new Error('crossSession disabled');
			const cwd = agent.session.header.cwd;
			if (!input) return JSON.stringify(await sessionRecall(runtime.store, cwd, { action: 'list' }), null, 2);
			const id = /^[1-9]\d*$/.test(input) ? Number(input) : input;
			const cp = await sessionRecall(runtime.store, cwd, { action: 'get', id });
			if (!cp) throw new Error('checkpoint missing');
			const brief = formatResumeBrief(cp, await currentGit(cwd));
			if (typeof createUserMessage !== 'function') throw new Error('host message factory unavailable');
			const message = createUserMessage({ content: [{ type: 'text', text: brief }], source: { kind: 'user' } });
			if (typeof agent.inject === 'function') await agent.inject(message);
			else if (typeof agent.inbox?.append === 'function') await agent.inbox.append('next-step', message);
			else throw new Error('host context injection unavailable');
			return 'Previous-session handoff injected as user context; verify the working tree.';
		});
	} catch {
		for (const dispose of disposers.reverse()) dispose();
		return { available: false, dispose() {} };
	}
	return {
		available: true,
		dispose() {
			for (const dispose of disposers.reverse()) dispose();
		},
	};
}
