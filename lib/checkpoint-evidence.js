import { redactText } from './cross-session.js';
import { sessionEvents } from './host-observation.js';
import { toolPaths, isWriteTool, isShellTool } from './guardrails.js';
// Derive bounded evidence from committed events, not hidden reasoning or full transcripts.
const unique = (xs, n) => [...new Set(xs.filter(Boolean))].slice(-n);
export function eventText(event) {
	const data = event?.data ?? {},
		blocks = data.message?.content ?? data.content;
	return Array.isArray(blocks)
		? blocks
				.filter((b) => b?.type === 'text' && typeof b.text === 'string')
				.map((b) => b.text)
				.join('\n')
		: '';
}
export function isToolFailure(event) {
	const data = event?.data ?? {}, msg = data.message ?? {};
	return event?.type === 'tool/result' && Boolean(data.error || msg.error || data.isError === true ||
		msg.isError === true || data.result?.isError === true || msg.result?.isError === true);
}
export function compactToolEvent(event) {
	const data = event?.data ?? {},
		message = data.message ?? {},
		tool = data.toolName ?? data.name ?? message.name ?? message.toolName ?? '';
	const raw = data.arguments ?? data.args ?? message.arguments;
	let args = raw;
	if (typeof raw === 'string')
		try {
			args = JSON.parse(raw);
		} catch {
			args = {};
		}
	const paths = toolPaths(args && typeof args === 'object' ? args : {}, tool)
		.filter((p) => typeof p === 'string')
		.slice(0, 8)
		.map((p) => redactText(p, 240));
	const failed = isToolFailure(event);
	const error = data.error ?? message.error;
	const nested = data.result ?? message.result;
	const detail = error?.message ?? (typeof error === 'string' ? error : undefined) ??
		(eventText(event) || eventText({ data: nested }) || 'Tool returned an error');
	return {
		seq: event?.seq,
		type: event?.type,
		tool: redactText(tool, 80),
		paths,
		status: event?.type === 'tool/call' ? 'running' : failed ? 'error' : 'complete',
		error: redactText(error?.code, 100),
		...(failed ? { errorDetail: redactText(detail, Infinity).slice(-400) } : {}),
	};
}
function gitFiles(status) {
	return String(status ?? '')
		.split('\n')
		.map((l) => /^(.{2}) (.+)$/.exec(l))
		.filter(Boolean)
		.map((m) => ({ path: redactText(m[2], 400), summary: 'Git status ' + m[1] }));
}
export function collectCheckpointEvidence(agent, git, tracked, board) {
	const events = sessionEvents(agent.session).slice(-250),
		files = new Map(gitFiles(git.status).map((f) => [f.path, f]));
	for (const path of tracked.dirtyFiles ?? [])
		if (path !== '<shell changes>')
			files.set(redactText(path, 400), {
				path: redactText(path, 400),
				summary: files.get(path)?.summary ?? 'Native write attempted',
			});
	for (const e of events) {
		if (e.type !== 'tool/call') continue;
		const row = compactToolEvent(e);
		if (isWriteTool(row.tool))
			for (const p of row.paths) files.set(p, { path: p, summary: row.tool + ' requested' });
	}
	const decisions = [],
		risks = [],
		next = [];
	let lastUser = '',
		lastAssistant = '';
	for (const e of events) {
		if (e.type === 'user/message' && (e.data?.message?.source ?? e.data?.source)?.kind === 'user') {
			lastUser = redactText(eventText(e), 500) || lastUser;
			continue;
		}
		if (e.type !== 'assistant/message') continue;
		const text = eventText(e);
		lastAssistant = redactText(text, 500) || lastAssistant;
		for (const line of text.split('\n')) {
			const clean = redactText(line.replace(/^\s*(?:[-*#]+|\d+\.)\s*/, ''), 400);
			if (/^(?:decision|decided|architecture decision|设计决策|决策|取舍|选择方案|采用方案)\s*[:：]/i.test(clean))
				decisions.push(clean);
			if (/^(?:risk|blocker|blocked|open issue|风险|阻塞|待确认|尚未完成)\s*[:：]/i.test(clean)) risks.push(clean);
			if (/^(?:next(?: step)?|todo|下一步|后续计划|待办)\s*[:：]/i.test(clean)) next.push(clean);
		}
	}
	for (const e of events.filter((e) => e.type === 'tool/result').slice(-20)) {
		const row = compactToolEvent(e);
		if (row.status === 'error') risks.push(`${row.tool || 'tool'}: ${row.error || row.errorDetail}`);
	}
	if (tracked.dirtyFiles?.length && !tracked.verified)
		risks.push('Latest modifications have not passed verification.');
	const pending = (board.tasks ?? []).filter((t) => t.status !== 'completed');
	return {
		title: agent.session.header?.title,
		goal: lastUser,
		modifiedFiles: [...files.values()].slice(0, 80),
		decisions: unique(decisions, 12),
		openRisks: unique(risks, 12),
		nextStep:
			next.at(-1) ??
			(pending.length
				? `Continue task ${pending[0].id}: ${pending[0].description || pending[0].role}`
				: lastAssistant
					? `Last reported status (not verified): ${lastAssistant}`
					: 'Review current Git status; no explicit next step recorded.'),
		swarmSnapshot: pending,
	};
}
