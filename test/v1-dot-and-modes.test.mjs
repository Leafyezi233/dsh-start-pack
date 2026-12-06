import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDotConcierge, createNativeDot } from '../lib/dot-concierge.js';
import { createAgent, createHost, loadHost } from './host-fixture.mjs';

test('opening a saved blank Dot reserves it without changing its identity', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const dotSessionId = randomUUID();
	const header = { cwd: directory, agentPreset: 'pp-dot' };
	const events = [];
	let closed = 0;
	const services = {
		sessionController: {
			create() { assert.fail('a saved Dot should keep its native session'); },
			async rename({ sessionId }) {
				assert.equal(sessionId, dotSessionId);
				assert.equal(closed, 1, 'reservation is durable before native session starts');
			},
		},
		sessionQuery: {
			async observeSession(id) {
				assert.equal(id, dotSessionId);
				return { header, events, [Symbol.dispose]() {} };
			},
		},
		sessionPersistence: {
			async open(id, mode) {
				assert.equal(id, dotSessionId);
				assert.equal(mode, 'write');
				return {
					async read() { return { events }; },
					async append(batch) { events.push(...batch); },
					async close() { closed++; },
				};
			},
		},
		workspaceRegistry: {
			async create(cwd) {
				assert.equal(cwd, directory);
				return { async attachSession(id) { assert.equal(id, dotSessionId); } };
			},
		},
	};
	await writeFile(join(directory, 'state.json'), JSON.stringify({ dotSessionId }));
	const dot = await createNativeDot({ get: key => services[key] }, { directory });
	const owner = { peer: { principal: { kind: 'owner' } } };
	assert.equal((await dot.remote(owner, {})).dotSessionId, dotSessionId);
	assert.deepEqual(events.map(({seq, type, data}) => ({seq, type, data})), [
		{ seq: 0, type: 'turn/start', data: { turn: 1 } },
		{ seq: 1, type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } },
	]);
	assert.equal((await dot.remote(owner, {})).dotSessionId, dotSessionId);
	assert.equal(closed, 1);
	assert.equal(events.length, 2);
});

test('Chat pins the native read-only sandbox and limits tools to reads', async (t) => {
	const fixture = await loadHost();
	t.after(fixture.dispose);
	const { ctx, listeners } = createHost(fixture.anchor);
	assert.equal(fixture.plugin.Config({}).headerWatermarkHud.get(), 'warn-only');
	assert.equal(fixture.plugin.Config({ headerWatermarkHud: 'always' }).headerWatermarkHud.get(), 'always');
	assert.throws(() => fixture.plugin.Config({ headerWatermarkHud: 'invalid' }), /allowed value/);
	await fixture.plugin.apply(ctx, fixture.plugin.Config({}));
	const agent = createAgent(ctx, { id: 'chat', agentPreset: 'pp-chat' });
	await listeners.get('agent/created')({ agent });
	const sandbox = agent.ctx.get('sandboxPolicy');
	assert.equal(sandbox.resolve({ session: agent.session }).mode, 'read-only');
	const { guard } = ctx.get('ppRuntime');
	for (const name of ['read', 'read_image', 'glob', 'grep', 'web_search', 'web_fetch', 'skill']) {
		assert.equal(guard({ agent, name, arguments: {} }), undefined, name);
	}
	for (const name of [
		'write',
		'edit',
		'bash',
		'pwsh',
		'run_code',
		'create_goal',
		'swarm_board',
		'subagent_scout',
	]) {
		assert.match(guard({ agent, name, arguments: {} }), /readonly-guard/, name);
	}
	agent.session.append('sandbox/mode', { mode: 'workspace-write' });
	await listeners.get('agent/pre-step')({ agent }, () => undefined);
	assert.equal(sandbox.resolve({ session: agent.session }).mode, 'read-only');
});

test('explicit recovery prepares the existing confirmed Dot when its native session is unfinished', async t => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-confirmed-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const dotSessionId = randomUUID();
	const statePath = join(directory, 'state.json');
	const original = JSON.stringify({ dotSessionId });
	await writeFile(statePath, original);
	let needsPreparation = true, preparations = 0;
	const dot = createDotConcierge({
		directory,
		async inspect(id) {
			assert.equal(id, dotSessionId);
			return { cwd: directory, needsPreparation };
		},
		create() { assert.fail('existing Dot must retain its native identity'); },
		async prepare(id, cwd) {
			assert.equal(id, dotSessionId);
			assert.equal(cwd, directory);
			preparations++;
			needsPreparation = false;
		},
	});
	const expected = { dotSessionId, cwd: directory, recreated: false };
	assert.deepEqual(await dot.recreateIncompatible({}, () => false), expected);
	assert.deepEqual(await dot.recreateIncompatible({}, () => false), expected);
	assert.equal(preparations, 1);
	assert.equal(await readFile(statePath, 'utf8'), original);
});

test('old Dot archives require explicit replacement and retain their original binding and memory', async t => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-incompatible-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const oldId = randomUUID();
	const original = JSON.stringify({ dotSessionId: oldId }) + '\n';
	const memory = 'Retain these long-term notes.';
	const state = join(directory, 'state.json');
	await writeFile(state, original);
	await writeFile(join(directory, 'memory.md'), memory);
	const nativeSessions = new Map();
	let oldError = new Error('turn/start does not open the expected turn');
	class RemoteError extends Error {
		constructor(code, message) { super(message); this.code = code; }
	}
	const services = {
		sessionController: {
			async inspect(id) {
				if (id === oldId) throw oldError;
				if (!nativeSessions.has(id)) throw Object.assign(new Error('not found'), { code: 'session/not-found' });
				return nativeSessions.get(id);
			},
			async create({ sessionId, agentPreset }) {
				nativeSessions.set(sessionId, { meta: { cwd: directory, agentPreset }, events: [{ type: 'turn/start', data: { turn: 1 } }] });
				return { sessionId, agentPreset };
			},
		},
		workspaceRegistry: { async create(path) { return { id: 'work', path }; } },
	};
	const dot = await createNativeDot({ get: key => services[key] }, { directory, RemoteError });
	const call = (action, kind = 'owner') => dot.remote({ peer: { principal: { kind } } }, { action });
	await assert.rejects(call('open'), { code: 'powerpack/dot-archive-incompatible' });
	await assert.rejects(call('recreateIncompatible', 'operator'), { code: 'powerpack/dot-owner-required' });
	assert.equal(await readFile(state, 'utf8'), original);
	assert.equal(nativeSessions.size, 0);
	const incompatible = oldError;
	oldError = new Error('Archive I/O failed');
	await assert.rejects(call('recreateIncompatible'), /Archive I\/O failed/);
	oldError = incompatible;
	const [created, concurrent] = await Promise.all([call('recreateIncompatible'), call('recreateIncompatible')]);
	assert.equal(created.recreated, true);
	assert.equal(concurrent.recreated, false);
	assert.equal(created.dotSessionId, concurrent.dotSessionId);
	assert.notEqual(created.dotSessionId, oldId);
	assert.equal(JSON.parse(await readFile(join(directory, 'replacement-' + oldId + '.json'), 'utf8')).dotSessionId, created.dotSessionId);
	assert.equal(await readFile(state, 'utf8'), original);
	assert.equal(await readFile(join(directory, 'memory.md'), 'utf8'), memory);
	assert.equal(nativeSessions.size, 1);
	assert.equal((await call('open')).dotSessionId, created.dotSessionId);
	assert.equal((await call('recreateIncompatible')).recreated, false);
});

test('a failed Dot recovery keeps the old active binding and reuses its reservation after restart', async t => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-incompatible-retry-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const oldId = randomUUID();
	await writeFile(join(directory, 'state.json'), JSON.stringify({ dotSessionId: oldId }));
	await writeFile(join(directory, 'memory.md'), 'original notes');
	const owner = { peer: { principal: { kind: 'owner' } } };
	const sessions = new Map(), agents = new Map();
	let didFail = false, newId;
	const services = {
		agents,
		sessionController: {
			async inspect(id) {
				if (id === oldId) throw new Error('turn/start does not open the expected turn');
				if (!sessions.has(id)) throw Object.assign(new Error('not found'), { code: 'session/not-found' });
				return sessions.get(id);
			},
			async create({ sessionId, agentPreset }) {
				assert.equal(newId, undefined, 'retry should not allocate another session');
				newId = sessionId;
				const row = { meta: { cwd: directory, agentPreset }, events: [] };
				const agent = { session: { id: sessionId, header: row.meta,
					append(type, data) { row.events.push({ type, data }); } } };
				assert.equal(dot.allowsCreation(agent), true);
				assert.equal(dot.owns(agent), false);
				agents.set(sessionId, agent);
				sessions.set(sessionId, row);
				return { sessionId, agentPreset };
			},
			async rename() {
				if (!didFail) {
					didFail = true;
					assert.equal((await dot.remote(owner, { action: 'binding' })).dotSessionId, oldId);
					assert.equal(dot.boundId(), oldId);
					throw new Error('temporary rename failure');
				}
			},
		},
		workspaceRegistry: { async create(path) { return { id: 'work', path }; } },
	};
	const ctx = { get: key => services[key] };
	const dot = await createNativeDot(ctx, { directory });
	await assert.rejects(dot.remote(owner, { action: 'recreateIncompatible' }), /temporary rename failure/);
	assert.equal(dot.boundId(), oldId);
	assert.equal(dot.owns(agents.get(newId)), false);
	assert.equal(dot.allowsCreation(agents.get(newId)), false);
	assert.equal((await dot.remote(owner, { action: 'binding' })).dotSessionId, oldId);
	await assert.rejects(readFile(join(directory, 'replacement-' + oldId + '.json')), { code: 'ENOENT' });
	const restarted = await createNativeDot(ctx, { directory });
	assert.equal(restarted.boundId(), oldId);
	assert.deepEqual(await restarted.remote(owner, { action: 'recreateIncompatible' }), {
		dotSessionId: newId, cwd: directory, recreated: true,
	});
	assert.equal(restarted.boundId(), newId);
	assert.equal(restarted.owns(agents.get(newId)), true);
	assert.equal(await readFile(join(directory, 'memory.md'), 'utf8'), 'original notes');
	assert.equal(JSON.parse(await readFile(join(directory, 'state.json'), 'utf8')).dotSessionId, oldId);
});

test('a legacy pending replacement is not active without a ready receipt', async t => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-incompatible-pending-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const oldId = randomUUID(), reservedId = randomUUID();
	await writeFile(join(directory, 'state.json'), JSON.stringify({ dotSessionId: oldId }));
	const link = join(directory, 'replacement-' + oldId + '.json');
	await writeFile(link, JSON.stringify({ dotSessionId: reservedId, pending: true }));
	const incompatible = new Error('turn/start does not open the expected turn');
	let created = false;
	const dot = createDotConcierge({
		directory,
		async inspect(id) {
			if (id === oldId) throw incompatible;
			assert.equal(id, reservedId);
			return created ? { cwd: directory } : null;
		},
		async create(id) {
			assert.equal(id, reservedId);
			created = true;
			return { cwd: directory };
		},
	});
	assert.equal(await dot.boundId(), oldId);
	await assert.rejects(dot.open({}), error => error === incompatible);
	assert.equal((await dot.recreateIncompatible({}, error => error === incompatible)).dotSessionId, reservedId);
	assert.equal(await dot.boundId(), reservedId);
});

test('Dot opens once across instances, survives restart and replaces deleted sessions without losing memory', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const sessions = new Map();
	let creates = 0;
	const options = {
		directory,
		inspect: async (id) => sessions.get(id) ?? null,
		create: async (id) => {
			creates++;
			await new Promise((r) => setTimeout(r, 10));
			const session = { cwd: '/workspace' };
			sessions.set(id, session);
			return session;
		},
	};
	const a = createDotConcierge(options),
		b = createDotConcierge(options);
	const opened = await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? a : b).open({})));
	assert.equal(new Set(opened.map((x) => x.dotSessionId)).size, 1);
	assert.equal(creates, 1);
	await a.updateMemory('token=secret123 ' + '😀'.repeat(5000));
	const memory = await b.memory();
	assert.doesNotMatch(memory, /secret123|�/);
	assert.ok(Buffer.byteLength(memory) <= 16384);
	assert.equal(await createDotConcierge(options).boundId(), opened[0].dotSessionId);
	sessions.delete(opened[0].dotSessionId);
	const replacement = await b.open({});
	assert.notEqual(replacement.dotSessionId, opened[0].dotSessionId);
	assert.equal(await a.memory(), memory);
	assert.equal(creates, 2);
});

test('Independent Dot registries reserve the same native identity through initial creation and replacement', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const independent = await import('../lib/dot-concierge.js?independent-registry');
	const sessions = new Map();
	const options = {
		directory,
		inspect: async (id) => sessions.get(id) ?? null,
		async create(id) {
			if (sessions.has(id)) throw new Error('already created');
			const row = { cwd: '/workspace' };
			sessions.set(id, row);
			return row;
		},
	};
	const registries = [createDotConcierge(options), independent.createDotConcierge(options)];
	const [a, b] = await Promise.all(registries.map((dot) => dot.open()));
	assert.equal(a.dotSessionId, b.dotSessionId);
	assert.equal(sessions.size, 1);
	sessions.delete(a.dotSessionId);
	const [c, d] = await Promise.all(registries.map((dot) => dot.open()));
	assert.equal(c.dotSessionId, d.dotSessionId);
	assert.notEqual(c.dotSessionId, a.dotSessionId);
	assert.equal(sessions.size, 1);
});

test('Dot RPC requires an owner or enabled legacy loopback and only its bound agent can write memory', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	const sessions = new Map();
	const storageFailure = new Error('Session storage unavailable');
	class ApiSessionNotFound extends Error {}
	const controller = {
		async inspect(id) {
			if (id === 'unavailable-source') throw storageFailure;
			if (!sessions.has(id)) throw new ApiSessionNotFound();
			return sessions.get(id);
		},
		async create({ sessionId, agentPreset, workspaceId }) {
			assert.equal(workspaceId, 'dot-workspace');
			sessions.set(sessionId, { meta: { cwd: join(directory, 'workspace'), agentPreset }, events: [] });
			return { sessionId, agentPreset };
		},
		async rename({ sessionId, title }) {
			assert.ok(sessions.has(sessionId));
			assert.equal(title, '助手');
		},
	};
	const webServer = { host: '127.0.0.1' };
	const services = {
		sessionController: controller,
		webServer,
		agents: {
			get(id) {
				return { session: { append: (type, data) => sessions.get(id).events.push({ type, data }) } };
			},
		},
		workspaceRegistry: {
			async create(path) {
				assert.equal(path, join(directory, 'workspace'));
				return { id: 'dot-workspace', path };
			},
		},
	};
	let allowLegacy = false;
	const ctx = { get: (name) => services[name] };
	const dot = await createNativeDot(ctx, { directory, allowLegacy: () => allowLegacy });
	const owner = { peer: { principal: { kind: 'owner' } } };
	const member = { peer: { principal: { kind: 'member' } } };
	const writeMemory = (invocation, text) => dot.remote(invocation, { action: 'updateMemory', text });
	await assert.rejects(dot.remote({}, {}), /authenticated owner/);
	await assert.rejects(writeMemory({}, 'blocked'), /authenticated owner/);
	assert.deepEqual(await dot.remote(owner, { action: 'binding' }), { dotSessionId: null });
	allowLegacy = true;
	await assert.rejects(dot.remote(member, {}), /authenticated owner/);
	await assert.rejects(writeMemory(member, 'blocked'), /authenticated owner/);
	webServer.host = '0.0.0.0';
	await assert.rejects(dot.remote({}, {}), /authenticated owner/);
	await assert.rejects(writeMemory({}, 'blocked'), /authenticated owner/);
	webServer.host = '127.0.0.1';
	await assert.rejects(dot.remote(owner, { sessionId: 'unavailable-source' }), (error) => error === storageFailure);
	assert.equal(sessions.size, 0);
	const { dotSessionId, cwd } = await dot.remote({}, { sessionId: 'deleted-source' });
	assert.equal(cwd, join(directory, 'workspace'));
	assert.equal(sessions.size, 1);
	const agent = { session: { id: dotSessionId, header: { agentPreset: 'pp-dot' } } };
	await assert.rejects(dot.tool({ session: { ...agent.session, id: 'other' } }, { action: 'update' }), /bound Dot/);
	await assert.rejects(
		dot.tool({ session: { ...agent.session, header: { agentPreset: 'pp-build' } } }, { action: 'read' }),
		/bound Dot/,
	);
	await dot.tool(agent, { action: 'update', text: 'token=secret123\nKeep the build check.' });
	const { memory } = await dot.remote(owner, { action: 'memory' });
	assert.doesNotMatch(memory, /secret123/);
	assert.match(memory, /Keep the build check/);
	await assert.rejects(writeMemory(owner, null), /requires text/);
	let injected;
	dot.inject({
		ctx: {
			get: () => ({
				context: ({ text }) => {
					injected = text;
				},
			}),
		},
	});
	const edited = await writeMemory(owner, 'token=another-secret\nUpdated note\n' + '界😊'.repeat(6000));
	assert.doesNotMatch(edited.memory, /another-secret|\uFFFD/);
	assert.ok(Buffer.byteLength(edited.memory) <= 16 * 1024);
	assert.ok(Buffer.byteLength(edited.memory) > 16 * 1024 - 4);
	assert.ok(injected().endsWith(edited.memory));
	assert.deepEqual(await dot.remote(owner, { action: 'memory' }), edited);
	assert.deepEqual(await writeMemory({}, ''), { memory: '' });
	assert.equal(injected(), '');
	assert.equal((await dot.remote(owner, {})).dotSessionId, dotSessionId);
});

test('Dot keeps reservation on failure and fails closed on storage or inspection errors', async (t) => {
	const directory = await mkdtemp(join(tmpdir(), 'dot-'));
	t.after(() => rm(directory, { recursive: true, force: true }));
	let attempts = 0,
		reserved;
	const options = {
		directory,
		inspect: async () => null,
		create: async (id) => {
			attempts++;
			reserved ??= id;
			assert.equal(id, reserved);
			if (attempts === 1) throw new Error('interrupted');
			return { cwd: '/x' };
		},
	};
	const dot = createDotConcierge(options);
	await assert.rejects(dot.open({}), /interrupted/);
	assert.equal((await dot.open({})).dotSessionId, reserved);
	const broken = createDotConcierge({
		...options,
		inspect: async () => {
			throw new Error('unavailable');
		},
	});
	await assert.rejects(broken.open({}), /unavailable/);
	assert.equal(attempts, 2);
	await writeFile(join(directory, 'state.json'), '{broken');
	await assert.rejects(dot.open({}), /Corrupt Dot state/);
	assert.equal(attempts, 2);
	await rm(join(directory, 'state.json'));
	await rm(directory, { recursive: true });
	await writeFile(directory, 'not a directory');
	await assert.rejects(dot.open({}));
	assert.equal(attempts, 2);
});
