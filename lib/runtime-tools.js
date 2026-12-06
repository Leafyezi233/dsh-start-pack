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
	const str = (description, values) => ({ type: 'string', description, ...(values ? { enum: values } : {}) });
	const strings = (description) => ({ type: 'array', description, items: { type: 'string' } });
	const boardChild = {
		taskId: str('Own task ID or the ID of the reviewed dependency'),
		command: str('Read-only command for verify'),
		useTempDir: { type: 'boolean', description: 'Mount a disposable temp directory outside workspace for test caches' },
		modifiedFiles: strings('Canonical paths changed by this task'),
		verifiedCommands: { type: 'array', description: 'Verification results', items: {
			type: 'object', additionalProperties: false, properties: { cmd: { ...str('Verification command'), required: true }, ok: { type: 'boolean', required: true } },
		} },
		result: str('Independent verifier verdict', ['passed', 'changes_requested']),
		notes: str('Concise verifier findings or required fixes (up to 600 characters)'),
		key: str('Artifact key for artifact_put or artifact_get'),
		value: { type: 'json', description: 'Compact redacted JSON artifact' },
	};
	const fields = {
		session_recall: { id: { type: 'json', description: 'Checkpoint ID or list index' }, query: str('Text to find in project handoffs'), limit: { type: 'integer', description: 'Maximum matching handoffs' } },
		subagent_ops: {
			agentId: str('Owned child agent ID for inspect or cancel'),
			agentIds: strings('Owned child agent IDs for wait or broadcast'),
			includeEnded: { type: 'boolean' },
			tail: { type: 'integer' },
			mode: str('Wait for all or any of the selected children', ['all', 'any']),
			timeoutMs: { type: 'integer' },
			reason: { type: 'string' },
			message: { type: 'string' },
		},
		swarm_board: {
			...boardChild,
			tasks: { type: 'array', description: 'Parent-only DAG tasks for plan', items: {
				type: 'object', additionalProperties: false, properties: {
					id: { ...str('Task ID'), required: true },
					role: { ...str('Agent role', ['scout', 'coder', 'verifier', 'fork']), required: true },
					dependsOn: strings('IDs of predecessor tasks'),
					writeScopes: strings('Disjoint workspace paths writable by this task'),
					description: str('Task objective and acceptance criteria'),
				},
			} },
		},
	};
	const register = (name, description, actions, fn, tools = ctx.tools, parameters = fields[name]) => {
		const definition = defineTool({
			name,
			description,
			parameters: { action: { type: 'string', enum: actions, required: true }, ...parameters },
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
		if (config.dotMemory && typeof runtime.dotMemory === 'function')
			register(
				'dot_memory',
				'Read or replace Dot’s saved memory.',
				['read', 'update'],
				runtime.dotMemory,
				ctx.tools,
				{ text: str('Reviewable notes to retain between turns') },
			);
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
			'drop',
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
						boardChild,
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
