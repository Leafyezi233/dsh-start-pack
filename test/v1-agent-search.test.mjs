import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { probeSearch } from '../lib/search-probe.js';
import { compactToolEvent } from '../lib/checkpoint-evidence.js';
import { buildMainSessionSnapshot, sideChatObservation, encodeSideChatObservation, createSideChatManager } from '../lib/sidechat.js';
import { createSwarmRuntime } from '../lib/swarm-runtime.js';
import { definitions, renderPreset } from '../scripts/sync-presets.mjs';

const pkg = (name, extra = {}) => ({ options: { name }, ...extra });
const stock = pkg('@deepseek-ai/dsh-web-search-deepseek');
const agg = pkg('dsh-web-search-aggregation');
const web = (name) => ({ id: 'web', options: { config: { searchProvider: name } } });
const ctx = (...rows) => ({ get: (key) => key === 'loader' && { *entries() { yield* rows; } } });
test('search status separates installed, enabled and selected plugins without invoking providers', () => {
	assert.equal(probeSearch(ctx(stock, pkg('@deepseek-ai/dsh-client-ui-settings-web-search'))).state, 'stock-selected');
	const pinned = probeSearch(ctx(stock, agg, web('deepseek-official')));
	assert.equal(pinned.state, 'stock-selected');
	assert.equal(pinned.selectedProvider, 'deepseek-official');
	assert.ok(pinned.installedProviders.includes(agg.options.name));
	const disabledStock = probeSearch(ctx(agg, { ...stock, disabled: true }));
	assert.equal(disabledStock.state, 'configured-unverified');
	assert.equal(disabledStock.selectedProvider, 'aggregated');
	assert.deepEqual(disabledStock.installedProviders, [stock.options.name, agg.options.name]);
	assert.deepEqual(disabledStock.enabledProviders, [agg.options.name]);
	assert.equal(probeSearch(ctx(agg, stock)).state, 'ambiguous-risk');
	assert.equal(probeSearch(ctx(agg, stock, web('aggregated'))).state, 'configured-unverified');
	assert.equal(probeSearch(ctx(agg, agg, web('aggregated'))).state, 'ambiguous-risk');
	assert.equal(probeSearch(ctx(stock, web('searxng'))).state, 'configuration-mismatch');
	const unsafe = probeSearch(ctx(stock, web('password=secret')));
	assert.equal(unsafe.state, 'configuration-mismatch');
	assert.doesNotMatch(JSON.stringify(unsafe), /secret/);
	assert.equal(probeSearch(ctx(), {}).state, 'no-provider');
	assert.equal(probeSearch(ctx(agg), { webTools: { get: () => false } }).state, 'disabled');
	assert.equal(probeSearch({ get: () => null }).state, 'unknown');
});

test('SearXNG endpoint settings and environment are checked locally and never serialized', () => {
	const sear = (baseURL) => ({ options: { name: 'dsh-web-search-searxng', config: { baseURL } } });
	const status = (baseURL, SEARXNG_URL) => probeSearch(ctx(stock, sear(baseURL), web('searxng')), {}, { SEARXNG_URL });
	assert.equal(status(undefined).state, 'endpoint-required');
	assert.equal(status('ftp://example.test').state, 'endpoint-required');
	assert.equal(status(' ', 'https://example.test').state, 'endpoint-required');
	assert.equal(status(undefined, 'https://example.test').state, 'configured-unverified');
	const configured = status({ get: () => 'https://user:fixture-secret@example.test' });
	assert.equal(configured.state, 'configured-unverified');
	assert.equal(configured.selectedProvider, 'searxng');
	assert.doesNotMatch(JSON.stringify(configured), /fixture-secret|example.test|https/);
});
test('native provider inventory does not make an enabled but unregistered provider look usable', () => {
	const rows = ctx(stock, agg);
	const c = { get: (key) => key === 'web'
		? { listProviders: () => ({ search: [{ id: 'deepseek-official' }] }) }
		: rows.get(key) };
	const status = probeSearch(c, {}, { DSH_WEB_SEARCH_PROVIDER: 'aggregated' });
	assert.equal(status.state, 'provider-not-registered');
	assert.equal(status.selectedProvider, 'aggregated');
	assert.deepEqual(status.registeredProviders, ['deepseek-official']);
});
test('official exa/perplexity and runtime-registered custom providers avoid false mismatch warnings', () => {
	const exa = pkg('@deepseek-ai/dsh-web-search-exa');
	const exaStatus = probeSearch(ctx(stock, exa, web('exa')));
	assert.equal(exaStatus.state, 'configured-unverified');
	assert.equal(exaStatus.selectedProvider, 'exa');

	const custom = pkg('dsh-web-search-anysearch');
	const withRegistry = (rows, ids) => ({
		get: (key) => key === 'web'
			? { listProviders: () => ({ search: ids.map((id) => ({ id })) }) }
			: rows.get(key),
	});
	const pinnedCustom = probeSearch(withRegistry(ctx(stock, custom, web('anysearch')), ['deepseek-official', 'anysearch']));
	assert.equal(pinnedCustom.state, 'configured-unverified');
	assert.equal(pinnedCustom.selectedProvider, 'anysearch');

	const singleCustom = probeSearch(withRegistry(ctx(custom), ['anysearch']));
	assert.equal(singleCustom.state, 'configured-unverified');
	assert.equal(singleCustom.selectedProvider, 'anysearch');
});

const event = (seq, result) => ({ type: 'tool/result', seq, data: { toolName: 'test', result } });
test('nested tool errors are detected and bounded; no raw secrets in the compact snapshot', () => {
	const fail = event(1, { isError: true, content: [{ type: 'text', text: 'Nope API_KEY=top-secret' }] });
	assert.equal(compactToolEvent(fail).status, 'error');
	assert.match(compactToolEvent(fail).errorDetail, /REDACTED/);
	assert.equal(compactToolEvent(event(2, { isError: false, stdout: 'not evidence' })).status, 'complete');
	const snapshot = buildMainSessionSnapshot({ session: { id: 'main', events: [fail] } });
	assert.equal(snapshot.lastError.seq, 1);
	assert.doesNotMatch(JSON.stringify(snapshot), /top-secret/);
});
test('sidecar gets a full snapshot, then only new events and changed state, with a gap fallback', () => {
	const old = { sessionId: 'x', recentEvents: [{ seq: 41 }, { seq: 42 }], swarm: { tasks: [] } };
	const first = sideChatObservation(old);
	assert.deepEqual(first.payload, old);
	assert.match(sideChatObservation(old, first.meta).payload, /unchanged/);
	const latest = { ...old, recentEvents: [...old.recentEvents, { seq: 43 }], swarm: { tasks: ['a'] } };
	const next = sideChatObservation(latest, first.meta);
	assert.deepEqual(next.payload.recentEvents, [{ seq: 43 }]);
	assert.deepEqual(next.payload.swarm.tasks, ['a']);
	assert.ok(next.payload.unchanged.includes('verification'));
	const gap = { ...latest, recentEvents: [{ seq: 55 }] };
	assert.deepEqual(sideChatObservation(gap, next.meta).payload, gap);
});
test('oversized sidecar context stays valid JSON and keeps the latest event', () => {
	const recentEvents = Array.from({ length: 12 }, (_, seq) => ({ seq, summary: 'x'.repeat(4000) }));
	const encoded = encodeSideChatObservation({ sessionId: 'main', recentEvents, verification: { password: 'fixture' } });
	assert.ok(encoded.length <= 24000);
	const decoded = JSON.parse(encoded);
	assert.equal(decoded.truncated, true);
	assert.ok(decoded.omitted.includes('olderRecentEvents'));
	assert.equal(decoded.recentEvents.at(-1).seq, 11);
	assert.doesNotMatch(encoded, /fixture/);
});
test('sidecar advances snapshot state only after a successful authorized turn', async () => {
	let fail = true;
	const messages = [];
	const m = createSideChatManager({
		authorize: (actor, id) => actor === 'owner' && id === 'main',
		create: () => ({}),
		dispose: () => {},
		policy: () => ({ mode: 'read-only', approval: 'never' }),
		snapshot: () => ({ sessionId: 'main', recentEvents: [{ seq: 1 }] }),
		run: (_, message) => { messages.push(message); if (fail) throw new Error('fixture'); },
	});
	const { sideSessionId } = await m.ask('owner', { targetSessionId: 'main', prompt: 'first' });
	fail = false;
	await m.ask('owner', { targetSessionId: 'main', sideSessionId, prompt: 'second' });
	await m.ask('owner', { targetSessionId: 'main', sideSessionId, prompt: 'third' });
	assert.match(messages[0], /"sessionId":"main"/);
	assert.match(messages[1], /"sessionId":"main"/);
	assert.match(messages[2], /unchanged since seq/);
	await m.dispose();
});
test('verifier feedback awaits a valid receipt, is redacted, and travels with reassignment', async (t) => {
	const cwd = await mkdtemp(join(tmpdir(), 'pp-review-v11'));
	t.after(() => rm(cwd, { recursive: true, force: true }));
	const board = createSwarmRuntime();
	board.plan('root', cwd, [{ id: 'writer', role: 'coder', writeScopes: ['example.js'] },
		{ id: 'review', role: 'verifier', dependsOn: ['writer'] }]);
	const bind = (taskId, actor) => { const lease = board.assign('root', { taskId }); board.bind('root', lease.id, actor); return lease; };
	bind('writer', 'w');
	board.end('w');
	bind('review', 'v');
	assert.throws(() => board.report('root', 'outsider', { taskId: 'writer', result: 'changes_requested', notes: 'fake' }));
	board.report('root', 'v', { taskId: 'writer', result: 'changes_requested', notes: 'fix test; token=abcdef' });
	assert.equal(board.snapshotFor('root').tasks[0].reviewNote, 'fix test; token=[REDACTED]');
	board.end('v', 'failed');
	assert.match(bind('writer', 'w2').previousReviewNote, /fix test/);
});
test('preset text distinguishes native self-audit and parent-only assignment', () => {
	const sections = Object.fromEntries(definitions.map((d, i) => [d.id, renderPreset(d, i).split('section: >-').at(-1).split('catalogFilter:')[0]]));
	assert.doesNotMatch(sections['self-audit'], /run_code/);
	assert.match(sections['swarm-full'], /仅主控/);
	assert.match(sections['swarm-full'], /受委派代理时使用原生工具/);
});
