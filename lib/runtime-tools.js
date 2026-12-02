import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { effectivePreset } from './sandbox-pin.js';
export const name = 'powerpack-runtime-tools';
export const inject = ['tools', 'ppRuntime'];
// A scoped tool registration, never a replacement for native PTC or policy.
export async function apply(ctx, config) {
	const runtime = ctx.get('ppRuntime');
	if (!runtime || typeof ctx.tools?.register !== 'function') return;
	let defineTool;
	try {
		const requireHost = createRequire(ctx.get('profileContext')?.installAnchor ?? import.meta.url);
		({ defineTool } = await import(pathToFileURL(requireHost.resolve('@deepseek-ai/dsh-tools')).href));
	} catch {
		return;
	}
	if (typeof defineTool !== 'function') return;
	const definitions = [];
	const fields = {
		session_recall: { id: { type: 'json' }, query: { type: 'string' }, limit: { type: 'integer' } },
		subagent_ops: {
			agentId: { type: 'string' },
			agentIds: { type: 'array', items: { type: 'string' } },
			includeEnded: { type: 'boolean' },
			tail: { type: 'integer' },
			mode: { type: 'string' },
			timeoutMs: { type: 'integer' },
			reason: { type: 'string' },
			message: { type: 'string' },
		},
		swarm_board: {
			command: { type: 'string' },
			taskId: { type: 'string' },
			tasks: { type: 'json' },
			modifiedFiles: { type: 'json' },
			verifiedCommands: { type: 'json' },
			result: { type: 'string' },
			key: { type: 'string' },
			value: { type: 'json' },
		},
	};
	const register = (name, description, actions, fn, tools = ctx.tools) => {
		const definition = defineTool({
			name,
			description,
			parameters: { action: { type: 'string', enum: actions, required: true }, ...fields[name] },
			output: {
				schema: { type: 'json' },
				render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
			},
			async execute(args, exec) {
				if (!exec.agent?.session) throw new Error('agent scope required');
				if (!actions.includes(args.action)) throw new Error('invalid action');
				return JSON.parse(JSON.stringify((await fn(exec.agent, args, exec.signal)) ?? null));
			},
		});
		const dispose = tools.register(definition);
		if (typeof dispose === 'function') definitions.push(dispose);
	};
	try {
		if (config.recall)
			register('session_recall', 'Recall project handoffs.', ['list', 'get', 'search'], runtime.recall);
		if (config.ops)
			register(
				'subagent_ops',
				'Observe or control owned children.',
				['list', 'inspect', 'wait', 'cancel', 'broadcast'],
				runtime.subagentOps,
			);
		const boardActions = [
			'plan',
			'assign',
			'report',
			'verify',
			'status',
			'artifact_put',
			'artifact_get',
			'release',
			'finalize',
		];
		if (config.board) register('swarm_board', 'Coordinate a scoped task board.', boardActions, runtime.board);
		else if (config.childBoard && typeof ctx.on === 'function') {
			const registered = new WeakSet();
			ctx.on('agent/created', ({ agent }) => {
				const preset = effectivePreset(agent);
				if (
					!['pp-review', 'pp-self-audit'].includes(preset) ||
					!runtime.isBoardChild(agent) ||
					registered.has(agent)
				)
					return;
				const tools = agent.ctx.get('tools');
				if (typeof tools?.register !== 'function') return;
				try {
					register(
						'swarm_board',
						'Report, verify read-only, or read a scoped task board.',
						['report', 'verify', 'status', 'artifact_put', 'artifact_get'],
						(current, args, signal) => {
							if (!runtime.isBoardChild(current)) throw new Error('Task membership ended');
							return runtime.board(current, args, signal);
						},
						tools,
					);
					registered.add(agent);
				} catch {
					runtime.setCapability?.('runtimeTools', false);
				}
			});
		}
		runtime.setCapability?.('runtimeTools', true);
	} catch {
		for (const dispose of definitions.reverse()) dispose();
		runtime.setCapability?.('runtimeTools', false);
	}
}
