import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { join, resolve } from 'node:path';
import { realpath } from 'node:fs/promises';
import { projectRoot, sessionRecall, formatResumeBrief, currentGit, redactText } from './cross-session.js';
const exec = promisify(execFile),
	FILE = 'MEMORY.local.md',
	START = '<!-- powerpack:handoff:start -->',
	END = '<!-- powerpack:handoff:end -->';
const git = (cwd, args) =>
	exec('git', ['-C', cwd, ...args], { timeout: 3000, maxBuffer: 65536, windowsHide: true });
export function updateMemoryBlock(previous, brief) {
	if (typeof previous !== 'string' || Buffer.byteLength(previous) > 65536)
		throw new Error('Local memory too large');
	const start = previous.indexOf(START),
		end = previous.indexOf(END);
	if (
		start < 0 !== end < 0 ||
		start > end ||
		(start >= 0 &&
			(previous.indexOf(START, start + START.length) >= 0 || previous.indexOf(END, end + END.length) >= 0))
	)
		throw new Error('Ambiguous memory markers');
	const text = redactText(brief, 8000).replaceAll(START, '[marker]').replaceAll(END, '[marker]');
	const block = START + '\n' + text + '\n' + END;
	const next =
		start < 0
			? previous + (previous && !previous.endsWith('\n') ? '\n\n' : previous ? '\n' : '') + block + '\n'
			: previous.slice(0, start) + block + previous.slice(end + END.length);
	if (Buffer.byteLength(next) > 65536) throw new Error('Local memory exceeds limit');
	return next;
}
// Explicit user command only. Do not silently add a repository file or write via Node fs.
export async function syncMemory(agent, runtime) {
	if (!runtime.feature('memory') || !runtime.feature('crossSession')) throw new Error('Local memory disabled');
	const session = agent?.session,
		cwd = session?.header?.cwd;
	if (!cwd || session.header.parentSession || session.id.startsWith('sidechat:'))
		throw new Error('Main workspace required');
	const fs = agent.ctx.get('fs'),
		policyService = agent.ctx.get('sandboxPolicy');
	if (
		!fs ||
		!['resolve', 'processPath', 'processPathFromHostPath', 'lstat', 'stat', 'readText', 'writeText'].every(
			(name) => typeof fs[name] === 'function',
		) ||
		typeof policyService?.resolve !== 'function'
	)
		throw new Error('Native guarded filesystem unavailable');
	const root = await projectRoot(cwd);
	if ((await realpath(cwd)) !== root) throw new Error('Run handoff from project root');
	const policy = policyService.resolve({ session });
	if (!['workspace-write', 'danger-full-access'].includes(policy?.mode))
		throw new Error('Workspace-write policy required');
	const tracked = await git(root, ['ls-files', '--', FILE]);
	if (tracked.stdout.trim()) throw new Error('Tracked memory file not supported');
	await git(root, ['check-ignore', '--quiet', '--', FILE]);
	const signal = AbortSignal.timeout(10000),
		path = join(root, FILE),
		info = await fs.lstat(path, { cwd: root }, signal);
	if (info && info.type !== 'file') throw new Error('Local memory must be a regular file');
	const target = await fs.resolve(path, { cwd: root, signal }),
		coordinate = fs.processPath(target),
		mapped = fs.processPathFromHostPath(path);
	if (
		typeof mapped !== 'string' ||
		resolve(mapped) !== resolve(coordinate) ||
		resolve(path) !== resolve(coordinate)
	)
		throw new Error('Filesystem target cannot be proven local to project');
	const denial = runtime.guard({ agent, name: 'write', arguments: { file_path: coordinate } });
	if (denial) throw new Error(denial);
	const before = await fs.stat(target, signal);
	if (
		Boolean(before) !== Boolean(info) ||
		(before &&
			(before.type !== 'file' ||
				before.version !== info.version ||
				!Number.isFinite(before.size) ||
				before.size > 65536))
	)
		throw new Error('Memory target changed or too large');
	const old = before ? await fs.readText(target, signal) : '';
	const cp = await sessionRecall(runtime.store, cwd, { action: 'get', id: session.id });
	if (!cp) throw new Error('Checkpoint unavailable');
	const next = updateMemoryBlock(old, formatResumeBrief(cp, await currentGit(cwd)));
	const latest = await fs.lstat(path, { cwd: root }, signal);
	if (
		Boolean(latest) !== Boolean(before) ||
		(latest && (latest.type !== 'file' || latest.version !== before.version))
	)
		throw new Error('Memory target changed during preparation');
	const currentPolicy = policyService.resolve({ session });
	if (currentPolicy?.mode !== policy.mode) throw new Error('Permission changed');
	await fs.writeText(
		target,
		next,
		before ? { kind: 'replaceIfVersion', version: before.version } : { kind: 'createIfAbsent' },
		signal,
		currentPolicy,
	);
	runtime.verification.modified(session.id, [coordinate]);
	return FILE;
}
