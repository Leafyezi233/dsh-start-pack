import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { DEFAULT_FEATURES, enabled } from '../lib/feature-gate.js';
import { resolveSideChatAccess, isLoopbackServer, createNativeSideChat } from '../lib/sidechat-host.js';

// 鉴权矩阵单一真相源与开关默认值。
test('feature gate: allowLegacyLocalSideChat defaults to false without disturbing true defaults', () => {
	assert.equal(DEFAULT_FEATURES.allowLegacyLocalSideChat, false);
	assert.equal(enabled({}, 'allowLegacyLocalSideChat'), false);
	assert.equal(enabled(undefined, 'allowLegacyLocalSideChat'), false);
	assert.equal(enabled({}, 'memory'), true);
	assert.equal(enabled({ allowLegacyLocalSideChat: true }, 'allowLegacyLocalSideChat'), true);
	assert.equal(enabled({ memory: false }, 'memory'), false);
});

test('access matrix: native owner always allowed; non-owner always denied', () => {
	const owner = { peer: { principal: { kind: 'owner' } } };
	assert.deepEqual(resolveSideChatAccess(owner, { allowLegacy: false }), {
		allowed: true, actor: 'owner', mode: 'native-owner',
	});
	assert.deepEqual(resolveSideChatAccess(owner, { allowLegacy: true, webServer: { host: '0.0.0.0' } }), {
		allowed: true, actor: 'owner', mode: 'native-owner',
	});
	for (const kind of ['operator', 'agent', 'guest']) {
		assert.deepEqual(resolveSideChatAccess({ peer: { principal: { kind } } }, { allowLegacy: true }), {
			allowed: false, actor: null, mode: 'non-owner-denied',
		});
	}
});

test('access matrix: missing principal denied by default, opted-in only on loopback', () => {
	assert.deepEqual(resolveSideChatAccess({}, { allowLegacy: false }), {
		allowed: false, actor: null, mode: 'principal-missing',
	});
	assert.deepEqual(resolveSideChatAccess(undefined, {}), {
		allowed: false, actor: null, mode: 'principal-missing',
	});
	assert.deepEqual(resolveSideChatAccess({}, { allowLegacy: true, webServer: { host: '0.0.0.0' } }), {
		allowed: false, actor: null, mode: 'non-loopback-denied',
	});
	assert.deepEqual(
		resolveSideChatAccess({}, { allowLegacy: true, webServer: { address: () => ({ address: '192.168.1.7' }) } }),
		{ allowed: false, actor: null, mode: 'non-loopback-denied' },
	);
	for (const webServer of [
		{ host: '127.0.0.1' },
		{ host: '::1' },
		{ host: 'localhost' },
		{ address: () => ({ address: '127.0.0.1' }) },
		undefined,
	]) {
		assert.deepEqual(resolveSideChatAccess({}, { allowLegacy: true, webServer }), {
			allowed: true, actor: 'legacy-local', mode: 'legacy-local-opt-in',
		});
	}
	assert.equal(isLoopbackServer({ host: '::ffff:127.0.0.1' }), true);
	assert.equal(isLoopbackServer({ host: '0.0.0.0' }), false);
	assert.equal(isLoopbackServer({}), true);
});

test('access matrix: the global sideChat switch overrides every actor', () => {
	assert.deepEqual(resolveSideChatAccess({ peer: { principal: { kind: 'owner' } } }, { sideChatEnabled: false }), {
		allowed: false, actor: null, mode: 'disabled',
	});
});

function makeAgent(id, cwd, preset = 'pp-build') {
	let mode = 'workspace-write';
	let approval = 'ask';
	const session = { id, header: { cwd, agentPreset: preset }, events: [] };
	const services = {
		sandboxPolicy: { resolve: () => ({ mode }), overrideOf: () => mode },
		approval: { effectivePolicy: () => approval },
		permissionPresets: {
			set: (_s, p) => {
				if (p === 'readonly-batch') {
					mode = 'read-only';
					approval = 'never';
				}
			},
		},
	};
	return { session, ctx: { get: (k) => services[k] }, model: { current: () => ({ provider: 'test', model: 'model' }) } };
}

function makeHarness({ allow, webServer = { host: '127.0.0.1' } }) {
	const main = makeAgent('main', '/tmp');
	const listeners = new Set();
	const created = [];
	const native = {
		async create(options) {
			created.push(options);
			const side = makeAgent(options.sessionId, '/tmp', 'pp-review');
			await options.setup(side.ctx);
			side.followup = () => {};
			side.whenIdle = async () => {};
			return { agent: side, dispose: async () => {} };
		},
	};
	const ctx = {
		get: (k) => (k === 'agents' ? native : k === 'agentPresets' ? { mount: async () => {} } : k === 'webServer' ? webServer : undefined),
		on: (name, fn) => {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
	const runtime = {
		feature: () => true,
		agentOf: (id) => (id === 'main' ? main : undefined),
		mainAgents: () => [main],
		statusFor: () => ({ preset: 'pp-build', context: { used: 1024 }, swarm: { leases: [] } }),
	};
	const side = createNativeSideChat(ctx, runtime, {
		setSandboxMode: () => {},
		createUserMessage: (x) => x,
		allowLegacy: () => allow.value,
	});
	return { side, created };
}

test('createNativeSideChat: legacy-local opt-in authorizes a local handle and hot-disables immediately', async () => {
	const allow = { value: true };
	const { side } = makeHarness({ allow });
	try {
		assert.equal(side.access({}).mode, 'legacy-local-opt-in');
		assert.equal((await side.list({}))[0].id, 'main');
		const { sideSessionId } = await side.ask({}, { targetSessionId: 'main', prompt: 'hello' });
		assert.match(sideSessionId, /^sidechat:/);
		await delay(3);
		allow.value = false;
		assert.equal(side.access({}).mode, 'principal-missing');
		assert.throws(() => side.poll({}, { sideSessionId }), /owner/);
		assert.throws(() => side.ask({}, { targetSessionId: 'main', prompt: 'again' }), /owner/);
		assert.throws(() => side.list({}), /owner/);
	} finally {
		await side.dispose();
	}
});

test('createNativeSideChat: opt-in still hard-denies non-owner principals and non-loopback hosts', async () => {
	const nonOwner = makeHarness({ allow: { value: true } });
	try {
		const denied = { peer: { principal: { kind: 'operator' } } };
		assert.equal(nonOwner.side.access(denied).mode, 'non-owner-denied');
		assert.throws(() => nonOwner.side.ask(denied, { targetSessionId: 'main', prompt: 'x' }), /owner/);
		assert.equal(nonOwner.created.length, 0);
	} finally {
		await nonOwner.side.dispose();
	}
	const remote = makeHarness({ allow: { value: true }, webServer: { host: '0.0.0.0' } });
	try {
		assert.equal(remote.side.access({}).mode, 'non-loopback-denied');
		assert.throws(() => remote.side.list({}), /loopback/);
	} finally {
		await remote.side.dispose();
	}
});
