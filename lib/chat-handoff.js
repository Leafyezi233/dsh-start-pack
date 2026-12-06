import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { compactToolEvent, eventText } from './checkpoint-evidence.js';
import { redactText } from './cross-session.js';
import { isReadonlyTool } from './guardrails.js';
import { sessionEvents } from './host-observation.js';

const workPresets = new Set(['pp-build', 'pp-self-audit', 'pp-swarm-lite', 'pp-swarm-full', 'pp-brief']);
const line = (text, limit) => redactText(text, Infinity).replace(/\s+/gu, ' ').trim().slice(0, limit);

function handoffBrief(meta, events) {
	let firstUser, latestUser, latestUserIndex = -1;
	for (const [index, event] of events.entries()) {
		const source = event.data?.message?.source ?? event.data?.source;
		if (event.type !== 'user/message' || (source && source.kind !== 'user')) continue;
		if (!eventText(event).trim()) continue;
		firstUser ??= event;
		latestUser = event;
		latestUserIndex = index;
	}
	const goal = line(eventText(firstUser), 180);
	const latest = line(eventText(latestUser), 300);
	let reply = '';
	const paths = new Set();
	for (let index = events.length - 1; index >= 0 && (!reply || paths.size < 5); index--) {
		const event = events[index];
		if (!reply && latestUser && index > latestUserIndex && event.type === 'assistant/message') reply = eventText(event).trim();
		if (event.type !== 'tool/call' || paths.size >= 5) continue;
		const tool = compactToolEvent(event);
		if (!isReadonlyTool(tool.tool)) continue;
		for (const path of tool.paths) {
			if (paths.size >= 5) break;
			const clean = line(path, 64);
			if (clean) paths.add(clean);
		}
	}
	const savedTitle = events.findLast(event => event.type === 'session/title')?.data?.title ?? meta.title;
	const zh = /\p{Script=Han}/u.test(latest || reply || savedTitle || '');
	const title = line(savedTitle, 80) || (zh ? '聊天会话' : 'Chat session');
	const head = (zh ? '来自只读聊天：' : 'From read-only Chat: ') + title +
		(latest ? '\n' + (zh ? '最新用户要求：' : 'Latest user request: ') + latest : '') +
		(firstUser !== latestUser && goal ?
			'\n' + (zh ? '早先目标（仅供参考）：' : 'Earlier goal (for context): ') + goal : '');
	const knownPaths = [];
	for (const path of paths) {
		if ([...knownPaths, path].join(', ').length > 180) break;
		knownPaths.push(path);
	}
	const files = knownPaths.length ? '\n' + (zh ? '已查看：' : 'Files inspected: ') + knownPaths.join(', ') : '';
	const points = redactText(reply, Infinity).split(/\r?\n/u)
		.map(text => text.replace(/^\s*(?:[-*•#>]+|\d+\.)\s*/u, '').trim()).filter(Boolean).slice(0, 3);
	const heading = zh ? '\n聊天结论：' : '\nChat findings:';
	const limit = Math.min(260, Math.floor((1000 - head.length - files.length - heading.length) / (points.length || 1)) - 3);
	return head + (points.length ? heading + points.map(point => '\n- ' + line(point, limit)).join('') : '') + files;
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

export function createChatHandoff(ctx, runtime, sidechat, dot) {
	return async (invocation, { sourceSessionId, targetPreset = 'pp-build' } = {}) => {
		const authorize = () => {
			if (!sidechat.access(invocation).allowed) throw new Error('Chat handoff requires an authenticated owner peer');
		};
		authorize();
		if (!workPresets.has(targetPreset)) throw new Error('Invalid work preset for chat handoff');
		if (typeof sourceSessionId !== 'string' || !sourceSessionId || sourceSessionId.startsWith('sidechat:') ||
			sourceSessionId === dot.boundId()) throw new Error('Chat handoff requires a main session');
		const sourceAgent = runtime.agentOf(sourceSessionId);
		const source = await inspectSource(ctx, sourceAgent, sourceSessionId);
		const { meta, events } = source ?? {};
		const preset = events?.findLast(event => event.type === 'agent-preset/selected')?.data?.agentPreset ?? meta?.agentPreset;
		if (typeof meta?.cwd !== 'string' || !isAbsolute(meta.cwd) || !Array.isArray(events) ||
			meta.parentSession || meta.sidecarOf || meta.origin === 'side' || preset === 'pp-dot')
			throw new Error('Chat handoff requires a main session in a native workspace');
		const brief = handoffBrief(meta, events);
		authorize();
		if (sourceAgent && runtime.feature('crossSession')) await runtime.checkpoint(sourceAgent).catch(() => {});
		const workspace = await ctx.get('workspaceRegistry').create(meta.cwd);
		const sessionId = randomUUID();
		const controller = ctx.get('sessionController');
		authorize();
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
		return { accepted: true, sessionId, targetPreset, brief };
	};
}
