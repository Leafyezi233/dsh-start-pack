import { sessionEvents } from './host-observation.js';
// The journal is a session-local extension event, never a model message or a
// system-prompt contribution. Restored leases are quarantined by the runtime.
export const SWARM_EVENT = 'powerpack/swarm-state';
const MAX = 512 * 1024;
function valid(state) {
	return (
		state?.version === 1 &&
		Array.isArray(state.tasks) &&
		state.tasks.length <= 100 &&
		Array.isArray(state.leases) &&
		state.leases.length <= 100 &&
		Array.isArray(state.artifacts) &&
		state.artifacts.length <= 32 &&
		Buffer.byteLength(JSON.stringify(state)) <= MAX
	);
}
export const swarmProjection = {
	key: 'powerpackSwarm',
	stateVersion: 1,
	stateSchema: {
		parse(value) {
			if (!value || !Number.isInteger(value.inherited) || !(value.state === null || valid(value.state)))
				throw new Error('invalid swarm projection');
			return value;
		},
	},
	init: (_header, inherited = 0) => ({ inherited, state: null, owner: null }),
	apply(state, event) {
		if (
			event.seq < state.inherited ||
			event.type !== SWARM_EVENT ||
			typeof event.data?.owner !== 'string' ||
			!valid(event.data?.state)
		)
			return state;
		return { ...state, state: event.data.state, owner: event.data.owner };
	},
};
export function installSwarmProjection(ctx, runtime) {
	if (typeof ctx.inject !== 'function') return;
	ctx.inject(['sessionProjections'], (scope) => {
		if (typeof scope.sessionProjections?.register !== 'function') return;
		try {
			scope.sessionProjections.register(swarmProjection);
			runtime.setCapability('swarmProjection', true);
		} catch {
			runtime.setCapability('swarmProjection', false);
		}
	});
}
export function readSwarmJournal(agent) {
	const session = agent.session;
	try {
		const state = agent.ctx.get('sessionProjections')?.stateOf?.(session, 'powerpackSwarm');
		if (state?.owner === session.id && valid(state.state)) return state.state;
	} catch {
		/* use native log if projection cache is not available */
	}
	for (const event of sessionEvents(session).slice().reverse())
		if (event.type === SWARM_EVENT && event.data?.owner === session.id && valid(event.data.state))
			return event.data.state;
	return null;
}
export function writeSwarmJournal(agent, state) {
	if (!agent?.session || !valid(state) || typeof agent.session.append !== 'function') return false;
	try {
		const result = agent.session.append(SWARM_EVENT, { owner: agent.session.id, state });
		if (result?.then) {
			void result.catch(() => {});
			return false;
		}
		return readSwarmJournal(agent)?.sequence === state.sequence;
	} catch {
		return false;
	}
}
