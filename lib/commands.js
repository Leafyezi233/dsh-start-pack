import { currentGit, formatResumeBrief, sessionRecall } from './cross-session.js';
import { syncMemory } from './memory-sync.js';
import { enabled } from './feature-gate.js';

class CommandError extends Error {}
const markdown = (value) =>
	String(value ?? 'unknown')
		.replace(/\s+/g, ' ')
		.replace(/[\\`*_\[\]<>|]/g, '\\$&');
const timestamp = (value) =>
	Number.isFinite(value) && !Number.isNaN(new Date(value).getTime())
		? new Date(value)
				.toISOString()
				.replace('T', ' ')
				.replace(/\.\d{3}Z$/, ' UTC')
		: 'Unknown time';
const json = (value) => JSON.stringify(value, null, 2);

function statusSummary(status, agent) {
	const { context, verification } = status;
	const sandbox = agent.ctx?.get?.('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode;
	return [
		'## Powerpack status',
		`- **Preset** · ${markdown(status.preset)}`,
		`- **Sandbox** · ${markdown(sandbox)}`,
		`- **Context** · ${Number.isFinite(context?.ratio) ? (100 * context.ratio).toFixed(1) + '%' : 'Unknown'} · Compaction ${markdown(status.compaction)}`,
		`- **Active subagents** · ${status.activeSubagents ?? 0}`,
		`- **Verification** · ${verification?.completionIssue ? markdown(verification.completionIssue) : 'No outstanding verification reported'}`,
	].join('\n');
}

function taskSummary({ tasks = [] }) {
	if (!tasks.length) return 'No tasks on the current swarm board.';
	return [
		'## Swarm tasks',
		...tasks.map(({ id, role, status, writeScopes, verified }) => {
			const scopes = writeScopes?.map(markdown).join(', ') || 'Read-only';
			const verdict = status === 'dropped' ? 'dropped' : verified
				? 'passed'
				: status === 'changes_requested'
					? status
					: status === 'completed'
						? 'unverified'
						: 'pending';
			return `- **${markdown(id)}** · ${markdown(role)} · ${markdown(status)} · ${scopes} · ${verdict}`;
		}),
	].join('\n');
}

function auditSummary(events) {
	if (!events.length) return 'No audit events for this session.';
	return [
		'## Session audit',
		...events
			.slice()
			.sort((a, b) => b.timestamp - a.timestamp)
			.map((event) => {
				const detail = Number.isFinite(event.offloaded)
					? ` · Offloaded ${event.offloaded}, kept ${event.kept}`
					: event.tool
						? ` · ${markdown(event.tool)}`
						: '';
				return `- ${timestamp(event.timestamp)} · ${markdown(event.type)}${detail}`;
			}),
	].join('\n');
}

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
				} catch (error) {
					return {
						kind: 'error',
						text:
							error instanceof CommandError
								? error.message
								: 'Powerpack could not read the host state. Try again after the session is ready.',
					};
				}
			},
		});
		if (typeof dispose === 'function') disposers.push(dispose);
	};
	const report = (name, description, read, format) =>
		register(name, description, async (agent, input) => {
			if (input && input !== '--json') throw new CommandError(`Use /${name} or /${name} --json.`);
			const value = await read(agent);
			return input === '--json' ? json(value) : format(value, agent);
		});
	const requireCrossSession = () => {
		if (!enabled(features, 'crossSession'))
			throw new CommandError(
				'Cross-session checkpoints are disabled. Enable them in Settings → DSH Powerpack → Advanced.',
			);
	};
	try {
		report(
			'pp-status',
			'Powerpack status and context watermark',
			(agent) => runtime.statusFor(agent),
			statusSummary,
		);
		report(
			'pp-swarm',
			'Current swarm task board',
			(agent) => runtime.swarm.snapshotFor(agent.session.id),
			taskSummary,
		);
		report(
			'pp-audit',
			'Current session audit events',
			(agent) => runtime.auditFor?.(agent.session.id, 20) ?? runtime.audit.forSession(agent.session.id, 20),
			auditSummary,
		);
		register(
			'pp-handoff',
			'Save a project handoff; optional --memory for ignored MEMORY.local.md',
			async (agent, input) => {
				requireCrossSession();
				if (input && input !== '--memory') throw new CommandError('Use /pp-handoff or /pp-handoff --memory.');
				await runtime.checkpoint(agent);
				if (input === '--memory') {
					try {
						await syncMemory(agent, runtime);
						return 'Project checkpoint saved; MEMORY.local.md updated.';
					} catch {
						return 'Project checkpoint saved. Check that MEMORY.local.md is ignored, untracked, and writable to sync local memory.';
					}
				}
				return 'Project checkpoint saved.';
			},
		);
		register('pp-resume', 'List checkpoints or resume by 1-based index or id', async (agent, input) => {
			requireCrossSession();
			const cwd = agent.session.header.cwd;
			if (!input || input === '--json') {
				const rows = await sessionRecall(runtime.store, cwd, { action: 'list', includeBranch: !input });
				if (input) return json(rows);
				if (!rows.length) return 'No project checkpoints saved. Use /pp-handoff to save one.';
				return [
					'## Project checkpoints',
					...rows.map(
						(row, index) =>
							`${index + 1}. ${timestamp(row.updatedAt)} · ${markdown(row.gitBranch || 'Unknown branch')} · ${markdown(row.title || row.goal || row.preset)}`,
					),
					'',
					'Use `/pp-resume <number>` to restore.',
				].join('\n');
			}
			if (input.startsWith('-') || /\s/.test(input) || input.length > 256 || /^0\d*$/.test(input))
				throw new CommandError('Use /pp-resume <number> or /pp-resume <checkpoint ID>.');
			const id = /^[1-9]\d*$/.test(input) ? Number(input) : input;
			const cp = await sessionRecall(runtime.store, cwd, { action: 'get', id });
			if (!cp)
				throw new CommandError(
					'Checkpoint not found. Use /pp-resume to list checkpoints or /pp-handoff to save one.',
				);
			const brief = formatResumeBrief(cp, await currentGit(cwd));
			if (typeof createUserMessage !== 'function')
				throw new CommandError(
					'The host cannot restore checkpoint context. Open a session on a supported DSH version.',
				);
			const message = createUserMessage({ content: [{ type: 'text', text: brief }], source: { kind: 'user' } });
			if (typeof agent.inject === 'function') await agent.inject(message);
			else if (typeof agent.inbox?.append === 'function') await agent.inbox.append('next-step', message);
			else
				throw new CommandError(
					'The host cannot inject checkpoint context into this session. Try opening a main session.',
				);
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
