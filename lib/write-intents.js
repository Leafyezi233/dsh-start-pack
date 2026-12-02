import { isAbsolute } from 'node:path';
import { effectivePreset } from './sandbox-pin.js';

const intents = {
	'fs/write-intent': 'write',
	'fs/edit-intent': 'edit',
	'fs/delete-intent': 'delete',
};

export function installWriteIntents(ctx, runtime) {
	for (const [event, name] of Object.entries(intents)) {
		ctx.on(
			event,
			async (target, actor, next) => {
				const agent = actor?.agent;
				const id = agent?.session?.id;
				if (id && (runtime.isManaged(id) || effectivePreset(agent)?.startsWith('pp-'))) {
					const path = agent.ctx.get('fs')?.processPath?.(target);
					if (typeof path !== 'string' || !isAbsolute(path)) {
						throw new Error('Powerpack cannot verify native absolute write target');
					}
					const denial = runtime.guard({ agent, name, callId: actor.callId, arguments: { file_path: path } });
					if (denial) throw new Error(denial);
				}
				return next();
			},
			{ prepend: true },
		);
	}
}
