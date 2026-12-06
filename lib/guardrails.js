import path from 'node:path';
import { realpathSync } from 'node:fs';
import { valueOf } from './compaction-gate.js';
import { searchPaths, shellCommand } from './shell-checks.js';
export const DEFAULT_GUARDRAILS = Object.freeze({
	protectSensitivePaths: true,
	blockDestructiveShell: true,
	selfAuditMode: 'strict',
});
const WRITE = new Set([
	'write',
	'edit',
	'apply_patch',
	'replace',
	'move',
	'delete',
	'mkdir',
	'rename',
	'copy',
	'str_replace_editor',
]);
const SHELL = new Set(['bash', 'pwsh', 'bash_persistent', 'pwsh_persistent']);
const READ = new Set([
	'read',
	'read_image',
	'glob',
	'grep',
	'skill',
	'web_search',
	'web_fetch',
	'present',
	'acp_status',
	'compress',
	'decompress',
	'search_context',
	'send_message',
	'list_agents',
	'subagent_ops',
	'swarm_board',
	'subagent_scout',
	'subagent_explore',
	'ask_user_question',
	'exit_plan_mode',
]);
export const CHAT_TOOLS = new Set([
	'read',
	'read_image',
	'glob',
	'grep',
	'skill',
	'web_search',
	'web_fetch',
	'acp_status',
	'compress',
	'decompress',
	'search_context',
]);
export const READONLY_PRESETS = new Set([
	'pp-chat',
	'pp-review',
	'pp-architect',
	'pp-swarm-scout',
	'readonly',
	'read-only',
]);
export function isReadonlyTool(name) {
	return READ.has(name);
}
export function isWriteTool(name) {
	return WRITE.has(name);
}
export function isShellTool(name) {
	return SHELL.has(name);
}
export function isGoalCompletion(name, args = {}) {
	return name === 'goal_complete' || (name === 'update_goal' && args.action === 'complete');
}
export function sensitivePath(file) {
	return String(file)
		.split(/[\\/]/)
		.some(
			(part) =>
				/^(?:\.git|id_rsa.*|.*\.(?:pem|key))$/i.test(part) ||
				(/^\.env/i.test(part) && part.toLowerCase() !== '.env.example'),
		);
}
// Shell inspection is deliberately a supplementary accident guard, not a
// parser or a security boundary. Native sandbox and write-intents still apply.
export function sensitiveShellCommand(command) {
	const paths = searchPaths(command);
	if (paths) return paths.some(sensitivePath);
	const text = String(command ?? '');
	return /(?:^|[\s\/\\'"=:,;|&<>])(?:\.git(?:[\/\\]|[\s'";|&<>]|$)|\.env(?!\.example(?:[\s'";|&<>]|$))[^\s'";|&<>]*|id_rsa[^\s'";|&<>]*|[^\s'";|&<>]+\.(?:pem|key)(?:[\s'";|&<>]|$))/i.test(
		text,
	);
}
export function destructiveCommand(command) {
	return /\bgit\s+(?:push\b[^\n;|&]*(?:--force(?:-with-lease)?\b|-f\b)|reset\s+--hard\b|clean\s+-[^\s]*f)|\brm\s+[^\n;|&]*-[^\s]*[rf][^\s]*|\b(?:remove-item|del|erase)\b[^\n;|&]*(?:-recurse|-force|\/s)|\b(?:format|mkfs(?:\.\w+)?)\b/i.test(
		String(command),
	);
}
// Canonicalize existing ancestors to catch symlink escapes, even for a new file.
export function canonicalWorkspacePath(cwd, file) {
	if (typeof file !== 'string' || !file.trim() || file.includes('\0')) throw new Error('invalid path');
	const root = realpathSync(cwd),
		absolute = path.resolve(root, file),
		suffix = [];
	let current = absolute,
		resolved;
	while (true) {
		try {
			resolved = realpathSync(current);
			break;
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
			const parent = path.dirname(current);
			if (parent === current) throw error;
			suffix.unshift(path.basename(current));
			current = parent;
		}
	}
	const target = path.join(resolved, ...suffix),
		relative = path.relative(root, target);
	if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative))
		throw new Error('path outside workspace');
	const normalized = relative.split(path.sep).join('/');
	return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}
export function toolPaths(args = {}, name) {
	const paths = [];
	for (const key of [
		'file_path',
		'path',
		'file',
		'filename',
		'target',
		'source',
		'destination',
		'old_path',
		'new_path',
	])
		if (typeof args[key] === 'string') paths.push(args[key]);
	if (Array.isArray(args.paths)) paths.push(...args.paths.filter((x) => typeof x === 'string'));
	if (name === 'apply_patch') {
		const patch = args.patch ?? args.patch_text ?? args.input;
		if (typeof patch !== 'string' || !patch.startsWith('*** Begin Patch')) return [];
		for (const line of patch.split(/\r?\n/u)) {
			const match = /^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/u.exec(line);
			if (match) paths.push(match[1]);
			else if (/^\*\*\* (?:Add File|Update File|Delete File|Move to):/u.test(line)) return [];
		}
	}
	return [...new Set(paths)];
}
export function createVerificationTracker() {
	const states = new Map();
	const get = (id) => {
		if (!states.has(id)) states.set(id, { revision: 0, dirty: new Set(), verifiedAt: -1, commands: [] });
		return states.get(id);
	};
	return {
		modified(id, paths) {
			const s = get(id);
			s.revision++;
			for (const p of paths) s.dirty.add(p);
		},
		revision: (id) => get(id).revision,
		verified(id, { command, ok, revision, reviewNote }) {
			const s = get(id);
			s.commands.push({ command: String(command).slice(0, 160), ok: ok === true });
			if (s.commands.length > 20) s.commands.shift();
			if (revision === s.revision) {
				s.verifiedAt = ok === true ? revision : -1;
				if (typeof reviewNote === 'string') s.review = { revision, note: reviewNote };
			}
		},
		reviewNote(id) {
			const state = states.get(id);
			return state?.review?.revision === state?.revision ? (state?.review?.note ?? '') : '';
		},
		ready(id) {
			const s = get(id);
			return s.dirty.size === 0 || s.verifiedAt === s.revision;
		},
		snapshot(id) {
			const s = states.get(id);
			return s
				? {
						dirtyFiles: [...s.dirty],
						revision: s.revision,
						verified: s.dirty.size === 0 || s.verifiedAt === s.revision,
						verifiedCommands: s.commands.map((c) => ({ ...c })),
					}
				: { dirtyFiles: [], revision: 0, verified: true, verifiedCommands: [] };
		},
		dispose: (id) => states.delete(id),
	};
}
export function isReadOnlyProgram(agent) {
	const get = (key) => agent?.ctx?.get?.(key);
	return (
		get('sandboxPolicy')?.resolve?.({ session: agent.session })?.mode === 'read-only' &&
		Boolean(get('ptcRuntime')?.sandboxMode)
	);
}
export function unverifiedRevision(verification, id, boardState) {
	const dirty = verification?.snapshot?.(id)?.dirtyFiles.slice(0, 5) ?? [];
	const tasks = boardState?.tasks.filter((t) => t.status !== 'dropped' && (t.status !== 'completed' || (t.writeScopes.length && !t.verified)));
	const unverified = new Set([
		...(tasks ?? []).map((t) => t.id),
		...(boardState?.leases ?? []).map((l) => l.taskId),
	]);
	return `unverified revision (dirty: ${dirty.join(', ') || 'none'}; unverified tasks: ${[...unverified].join(', ') || 'none'})`;
}
export function checkGuard(
	{ name, agent, callId, arguments: args = {} },
	{ profiles = [], config = {}, audit, verification, scopeCheck, lease, requiresScope = false } = {},
) {
	const id = agent?.session?.id,
		cwd = agent?.session?.header?.cwd;
	const deny = (kind, message) => {
		audit?.record(id, kind, name, callId);
		return (profiles.includes('readonly-strict') ? 'readonly-guard: ' : 'powerpack: ') + message;
	};
	if (profiles.includes('readonly-strict')) {
		if (name === 'run_code') {
			if (!isReadOnlyProgram(agent) || args.sandbox_permissions !== undefined)
				return deny('scope_conflict', 'run_code requires the native read-only sandbox without escalation');
			return;
		}
		if (args.sandbox_permissions !== undefined) return deny('scope_conflict', 'read-only role forbids escalation');
		if (!READ.has(name)) return deny('scope_conflict', 'tool unavailable in readonly-strict');
	}
	if (profiles.includes('unattended-batch') && ['ask_user_question', 'exit_plan_mode'].includes(name))
		return deny('destructive_cmd', 'interactive tool disabled in unattended mode');
	if (WRITE.has(name)) {
		const paths = toolPaths(args, name);
		if (!cwd || !paths.length) return deny('protected_path', 'write destination cannot be validated');
		for (const p of paths) {
			let normalized;
			try {
				normalized = canonicalWorkspacePath(cwd, p);
			} catch {
				return deny('protected_path', 'write destination escapes workspace or cannot be resolved');
			}
			if (valueOf(config.protectSensitivePaths, true) && (sensitivePath(p) || sensitivePath(normalized)))
				return deny('protected_path', 'sensitive path');
			if (requiresScope && (!scopeCheck || !scopeCheck(normalized)))
				return deny(
					'scope_conflict',
					lease
						? `write outside lease "${lease.taskId}" (target: ${normalized}; allowed: ${lease.writeScopes.join(', ') || 'none'})`
						: `write overlaps active child lease (target: ${normalized})`,
				);
		}
	}
	if (SHELL.has(name)) {
		if (requiresScope)
			return deny(
				'scope_conflict',
				'direct shell disabled in scoped lease; use swarm_board(action="verify") for read-only verification',
			);
		if (valueOf(config.protectSensitivePaths, true) && sensitiveShellCommand(shellCommand(args)))
			return deny(
				'protected_path',
				'shell references a protected path; use explicit native read tools for inspection',
			);
		if (
			profiles.includes('unattended-batch') &&
			valueOf(config.blockDestructiveShell, true) &&
			destructiveCommand(shellCommand(args))
		)
			return deny('destructive_cmd', 'destructive shell command');
	}
	if (requiresScope && args.sandbox_permissions !== undefined)
		return deny('scope_conflict', 'scoped transport forbids escalation');
	if (
		requiresScope &&
		name !== 'run_code' &&
		!WRITE.has(name) &&
		!READ.has(name) &&
		!['goal_complete', 'update_goal', 'get_goal', 'create_goal'].includes(name)
	)
		return deny('scope_conflict', 'unknown tool cannot prove scope safety');
	if (
		profiles.includes('self-audit-verified') &&
		(isGoalCompletion(name, args) || (name === 'swarm_board' && args.action === 'finalize')) &&
		valueOf(config.selfAuditMode, 'strict') !== 'off' &&
		!verification?.ready(id)
	) {
		if (valueOf(config.selfAuditMode, 'strict') === 'warn') {
			audit?.record(id, 'audit_gate', name, callId);
			return;
		}
		return deny('audit_gate', unverifiedRevision(verification, id));
	}
}
