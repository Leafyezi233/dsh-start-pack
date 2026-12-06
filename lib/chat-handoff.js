import { createHash, randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { compactToolEvent, eventText } from './checkpoint-evidence.js';
import { redactText } from './cross-session.js';
import { isReadonlyTool } from './guardrails.js';
import { sessionEvents } from './host-observation.js';

const workPresets = new Set(['pp-build', 'pp-self-audit', 'pp-swarm-lite', 'pp-swarm-full', 'pp-brief']);
const sessionIdPattern = /^[a-z0-9][a-z0-9._:-]{0,127}$/i;
const receiptIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const briefMaxBytes = 8192, excerptsMaxBytes = 1024;
const receiptTtlMs = 15 * 60_000, receiptLimit = 64;
const prefixMaxEvents = 4096, prefixMaxBytes = 2 * 1024 * 1024;
const byteLength = value => Buffer.byteLength(value, 'utf8');

function cleanText(text) {
	return redactText(String(text ?? '').replace(/\r\n?/gu, '\n')
		.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, ''), Infinity);
}
function truncateBytes(text, max) {
	if (byteLength(text) <= max) return text;
	let bytes = 0, chars = 0;
	for (const codepoint of text) {
		bytes += byteLength(codepoint);
		if (bytes > max - byteLength('…')) break;
		chars += codepoint.length;
	}
	return text.slice(0, chars) + '…';
}
const line = (text, max) => truncateBytes(cleanText(text).replace(/\s+/gu, ' ').trim(), max);
function userEvent(event) {
	const source = event.data?.message?.source ?? event.data?.source;
	return event.type === 'user/message' && (!source || source.kind === 'user');
}

function handoffBrief(meta, events, sourceSessionId) {
	let userTurns = '', userCount = 0, latestUserIndex = -1, tooLong = false, nonText = false;
	const savedTitle = events.findLast(event => event.type === 'session/title')?.data?.title ?? meta.title;
	let zh = /\p{Script=Han}/u.test(savedTitle ?? '');
	// Keep only bounded output in memory; don't silently shorten user turns.
	for (const [index, event] of events.entries()) {
		if (!userEvent(event)) continue;
		const blocks = event.data?.message?.content ?? event.data?.content;
		if (!Array.isArray(blocks) || blocks.some(b => b?.type !== 'text' || typeof b.text !== 'string')) nonText = true;
		const text = cleanText(eventText(event));
		if (!text.trim()) continue;
		zh ||= /\p{Script=Han}/u.test(text);
		latestUserIndex = index;
		if (tooLong || nonText) continue;
		const entry = '\n\n[#' + (++userCount) + ']\n' + text;
		if (byteLength(userTurns) + byteLength(entry) > briefMaxBytes) tooLong = true;
		else userTurns += entry;
	}
	const title = line(savedTitle, 120) || (zh ? '聊天会话' : 'Chat session');
	const head = (zh ? '来自只读聊天：' : 'From read-only Chat: ') + title +
		(zh ? '\n原会话 ID：' : '\nOriginal session ID: ') + sourceSessionId;
	const userHeader = zh ? '\n\n用户消息摘录（按原顺序，已脱敏）：' : '\n\nUser messages (in order, redacted):';
	const main = head + userHeader + userTurns;
	const incomplete = why => ({
		complete: false,
		brief: head + '\n\n' + (zh
			? '交接上下文不完整（' + why + '）。请先打开原聊天，查看完整要求后再开始工作。不要仅根据此草稿执行。'
			: 'Incomplete handoff (' + why + '). Open the original Chat and read the full requirements before working. Do not act on this draft alone.'),
	});
	if (nonText) return incomplete(zh ? '包含未转交的非文字内容' : 'non-text content was not transferred');
	if (tooLong || byteLength(main) > briefMaxBytes) return incomplete(zh ? '超过 8 KiB' : 'over 8 KiB');
	if (!userCount) return incomplete(zh ? '无可转交的用户消息' : 'no user messages available');

	let reply = '';
	const paths = new Set();
	for (let index = events.length - 1; index >= 0 && (!reply || paths.size < 5); index--) {
		const event = events[index];
		if (!reply && index > latestUserIndex && event.type === 'assistant/message') reply = eventText(event).trim();
		if (event.type !== 'tool/call' || paths.size >= 5) continue;
		const tool = compactToolEvent(event);
		if (!isReadonlyTool(tool.tool)) continue;
		for (const path of tool.paths) {
			if (paths.size >= 5) break;
			const clean = line(path, 96);
			if (clean) paths.add(clean);
		}
	}
	const points = cleanText(reply).split('\n')
		.map(text => text.replace(/^\s*(?:[-*•#>]+|\d+\.)\s*/u, '').trim()).filter(Boolean).slice(0, 3);
	const extras = [
		points.length
			? (zh ? '\n\n助手摘录（未经确认）：' : '\n\nAssistant excerpt (not verified):') +
				points.map(point => '\n- ' + truncateBytes(point, 180)).join('')
			: '',
		paths.size ? (zh ? '\n\n读取路径线索：' : '\n\nRead-tool path hints: ') + [...paths].join(', ') : '',
	];
	let brief = main, remaining = Math.min(excerptsMaxBytes, briefMaxBytes - byteLength(main));
	for (const extra of extras) {
		const bytes = byteLength(extra);
		if (bytes <= remaining) { brief += extra; remaining -= bytes; }
	}
	return { brief, complete: true };
}

async function inspectSource(ctx, agent, id) {
	if (agent?.session?.id === id) return { meta: agent.session.header, events: sessionEvents(agent.session) };
	const controller = ctx.get('sessionController');
	if (typeof controller?.inspect === 'function') return controller.inspect(id);
	const query = ctx.get('sessionQuery');
	if (typeof query?.observeSession !== 'function') throw new Error('Native session observation unavailable');
	const observation = await query.observeSession(id, { projectionMode: 'none' });
	try {
		return { meta: observation.header, events: observation.events };
	} finally {
		observation[Symbol.dispose]();
	}
}

function checkedSource(source) {
	const { meta, events } = source ?? {};
	const preset = Array.isArray(events)
		? events.findLast(event => event.type === 'agent-preset/selected')?.data?.agentPreset ?? meta?.agentPreset
		: undefined;
	if (typeof meta?.cwd !== 'string' || !isAbsolute(meta.cwd) || !Array.isArray(events) ||
		meta.parentSession || meta.sidecarOf || meta.origin === 'side' || preset === 'pp-dot')
		throw new Error('Chat handoff requires a main session in a native workspace');
	return { meta, events };
}

function stableFields(_key, value) {
	// Some native observation paths deserialize the same object with a different key order.
	if (value && typeof value === 'object' && !Array.isArray(value))
		return Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]]));
	return value;
}
function prefixDigest(meta, events, cutoff) {
	if (cutoff > prefixMaxEvents || events.length < cutoff) return null;
	const hash = createHash('sha256');
	try {
		hash.update(JSON.stringify([meta.cwd, meta.title, meta.agentPreset], stableFields));
		let bytes = 0;
		for (let i = 0; i < cutoff; i++) {
			const event = JSON.stringify(events[i], stableFields);
			if (typeof event !== 'string') return null;
			bytes += byteLength(event);
			if (bytes > prefixMaxBytes) return null;
			hash.update('\n').update(event);
		}
		return hash.digest('hex');
	} catch {
		// Unsupported or non-serializable host event data cannot be safely recovered.
		return null;
	}
}

export function createChatHandoff(ctx, runtime, dot, { now = Date.now } = {}) {
	const receipts = new Map(), browserOwners = new WeakMap(), scopeSalt = randomUUID();
	function ownerIdentity(invocation) {
		const peer = invocation?.peer, principal = peer?.principal;
		if (principal?.kind !== 'owner') return null;
		if (typeof principal.id === 'string' && principal.id.length > 0 && principal.id.length <= 256)
			return 'principal:' + principal.id;
		// Native browserPeer is a singleton for the authenticated host owner across reloads.
		// A generic owner-like Peer or legacy local opt-in is not sufficient for recovery.
		if (ctx.get('connection')?.browserPeer !== peer) return null;
		if (!browserOwners.has(peer)) browserOwners.set(peer, 'browser:' + randomUUID());
		return browserOwners.get(peer);
	}
	function authorized(invocation) {
		return !invocation?.peer?.signal?.aborted && dot.access(invocation).allowed;
	}
	function authorize(invocation) {
		if (!authorized(invocation)) throw new Error('Chat handoff requires an authenticated owner peer');
	}
	function saveReceipt(info) {
		const issuedAt = now();
		for (const [id, record] of receipts) if (record.expiresAt <= issuedAt) receipts.delete(id);
		while (receipts.size >= receiptLimit) receipts.delete(receipts.keys().next().value);
		const receiptId = randomUUID();
		receipts.set(receiptId, { ...info, expiresAt: issuedAt + receiptTtlMs });
		return receiptId;
	}
	async function recover(invocation, { sessionId, receiptId }) {
		const owner = ownerIdentity(invocation);
		if (!owner || typeof receiptId !== 'string' || !receiptIdPattern.test(receiptId)) return { accepted: false };
		const record = receipts.get(receiptId);
		if (!record || record.sessionId !== sessionId || record.owner !== owner) return { accepted: false };
		if (record.expiresAt <= now()) {
			receipts.delete(receiptId);
			return { accepted: false };
		}
		const { sourceSessionId, targetPreset, cutoff, digest } = record;
		let source;
		try {
			source = checkedSource(await inspectSource(ctx, runtime.agentOf(sourceSessionId), sourceSessionId));
		} catch {
			return { accepted: false };
		}
		authorize(invocation);
		if (ownerIdentity(invocation) !== owner || receipts.get(receiptId) !== record || record.expiresAt <= now() ||
			sourceSessionId === dot.boundId() || prefixDigest(source.meta, source.events, cutoff) !== digest)
			return { accepted: false };
		const result = handoffBrief(source.meta, source.events.slice(0, cutoff), sourceSessionId);
		return { accepted: true, sessionId, targetPreset, sourceSessionId, receiptId, ...result };
	}
	const handoff = async (invocation, request = {}) => {
		authorize(invocation);
		if (request?.action === 'recover') return recover(invocation, request);
		if (request?.action !== undefined && request.action !== 'create') throw new Error('Unknown Chat handoff action');
		const { sourceSessionId, targetPreset = 'pp-build' } = request ?? {};
		if (!workPresets.has(targetPreset)) throw new Error('Invalid work preset for chat handoff');
		if (typeof sourceSessionId !== 'string' || !sessionIdPattern.test(sourceSessionId) ||
			sourceSessionId.startsWith('sidechat:') || sourceSessionId === dot.boundId())
			throw new Error('Chat handoff requires a main session');
		const owner = ownerIdentity(invocation);
		const sourceAgent = runtime.agentOf(sourceSessionId);
		const { meta, events } = checkedSource(await inspectSource(ctx, sourceAgent, sourceSessionId));
		const cutoff = events.length;
		const result = handoffBrief(meta, events, sourceSessionId);
		const digest = owner ? prefixDigest(meta, events, cutoff) : null;
		authorize(invocation);
		if (sourceAgent && runtime.feature('crossSession')) await runtime.checkpoint(sourceAgent).catch(() => {});
		const workspace = await ctx.get('workspaceRegistry').create(meta.cwd);
		const sessionId = randomUUID();
		const controller = ctx.get('sessionController');
		authorize(invocation);
		if (typeof controller?.create === 'function') {
			const opened = await controller.create({ sessionId, workspaceId: workspace.id, agentPreset: targetPreset });
			if (opened?.sessionId !== sessionId || opened?.agentPreset !== targetPreset)
				throw new Error('Could not verify the new work session');
		} else {
			const { header } = ctx.get('sessions').prepare(sessionId, { meta: { cwd: workspace.path, agentPreset: targetPreset } });
			const handle = await ctx.get('sessionPersistence').create(header);
			await handle.close();
			await workspace.attachSession(sessionId);
		}
		authorize(invocation);
		const receiptId = digest && ownerIdentity(invocation) === owner
			? saveReceipt({ owner, sourceSessionId, sessionId, targetPreset, cutoff, digest })
			: null;
		return { accepted: true, sessionId, targetPreset, sourceSessionId, ...result, ...(receiptId && { receiptId }) };
	};
	handoff.scope = invocation => {
		if (!authorized(invocation)) return null;
		const owner = ownerIdentity(invocation);
		return owner ? createHash('sha256').update(scopeSalt).update(owner).digest('hex') : null;
	};
	return handoff;
}
