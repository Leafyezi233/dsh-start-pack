import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile, rename, rm, stat, realpath } from 'node:fs/promises';
import { join, resolve, relative, isAbsolute, sep, dirname, basename } from 'node:path';
import { homedir } from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const exec = promisify(execFile);
export const defaultStore = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'powerpack', 'checkpoints');
const LIMIT = 20,
	MAX = 64 * 1024;
const redactionRules = [
	{
		category: 'private-key',
		pattern: /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?(?:-----END [^-]*PRIVATE KEY-----|$)/g,
		replace: () => '[REDACTED]',
	},
	{
		category: 'token-prefix',
		pattern: /\b(?:sk-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9_]{8,}|github_pat_[A-Za-z0-9_]{8,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g,
		replace: () => '[REDACTED]',
	},
	{
		category: 'key-value-secret',
		pattern: /(["']?)([A-Za-z0-9_-]*(?:authorization|(?:api[_-]?)?key|token|password|secret|credential))\1\s*[:=]\s*(?:Bearer\s+)?(?:"[^"\n]*"|'[^'\n]*'|[^\s,;]+)/gi,
		replace: (m) => `${m[1]}${m[2]}${m[1]}=[REDACTED]`,
	},
	{
		category: 'url-credentials',
		pattern: /([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]*:[^\s/@]+@/gi,
		replace: (m) => `${m[1]}[REDACTED]@`,
	},
];

export function redactText(input, max = 1000) {
	let out = String(input ?? '');
	for (const rule of redactionRules) {
		const re = new RegExp(rule.pattern.source, rule.pattern.flags);
		out = out.replace(re, (...args) => rule.replace(args));
	}
	return out.slice(0, max);
}
async function git(cwd, args, trim = true) {
	try {
		const { stdout } = await exec('git', ['--no-optional-locks', '-C', cwd, ...args], {
			timeout: 2500,
			maxBuffer: 128 * 1024,
			windowsHide: true,
		});
		return trim ? stdout.trim() : stdout.replace(/\r?\n$/, '');
	} catch {
		return null;
	}
}
export async function projectRoot(cwd) {
	const absolute = resolve(cwd);
	const root = await git(absolute, ['rev-parse', '--show-toplevel']);
	return realpath(root || absolute);
}
export function projectKey(cwd) {
	return createHash('sha256')
		.update(process.platform === 'win32' ? resolve(cwd).toLowerCase() : resolve(cwd))
		.digest('hex')
		.slice(0, 16);
}
export async function currentGit(cwd) {
	const [head, branch, status] = await Promise.all([
		git(cwd, ['rev-parse', 'HEAD']),
		git(cwd, ['branch', '--show-current']),
		git(cwd, ['status', '--porcelain=v1', '--untracked-files=normal'], false),
	]);
	return { head, branch, status: redactText(status, 6000) };
}
function idFile(id) {
	if (typeof id !== 'string' || !id || id.length > 256) throw new TypeError('invalid checkpoint id');
	return createHash('sha256').update(id).digest('hex') + '.json';
}
const list = (items, mapper) => (Array.isArray(items) ? items.slice(0, 100).map(mapper) : []);
function fields(value, updatedAt = Date.now()) {
	return {
		version: 1,
		sessionId: redactText(value.sessionId, 256),
		preset: redactText(value.preset, 80),
		updatedAt,
		gitBranch: redactText(value.gitBranch, 200),
		gitHead: redactText(value.gitHead, 80),
		title: redactText(value.title, 300),
		goal: redactText(value.goal, 2000),
		modifiedFiles: list(value.modifiedFiles, (x) =>
			typeof x === 'string'
				? { path: redactText(x, 400), summary: '' }
				: { path: redactText(x?.path, 400), summary: redactText(x?.summary, 400) },
		),
		verifiedCommands: list(value.verifiedCommands, (x) => ({
			cmd: redactText(x?.cmd ?? x?.command, 300),
			ok: x?.ok === true,
		})),
		decisions: list(value.decisions, (x) => redactText(x, 500)),
		openRisks: list(value.openRisks, (x) => redactText(x, 500)),
		nextStep: redactText(value.nextStep, 1200),
		swarmSnapshot: list(value.swarmSnapshot, (x) => ({
			id: redactText(x?.id, 100),
			status: redactText(x?.status, 40),
			reviewNote: redactText(x?.reviewNote, 240),
			writeScopes: list(x?.writeScopes, (p) => redactText(p, 300)),
		})),
	};
}
async function canonicalFuture(p) {
	const suffix = [];
	let current = resolve(p);
	for (;;) {
		try {
			return join(await realpath(current), ...suffix);
		} catch (e) {
			if (e.code !== 'ENOENT') throw e;
			const parent = dirname(current);
			if (parent === current) throw e;
			suffix.unshift(basename(current));
			current = parent;
		}
	}
}
async function directory(store, cwd) {
	const root = await projectRoot(cwd),
		dest = await canonicalFuture(join(resolve(store), projectKey(root)));
	const rel = relative(root, dest);
	if (rel === '' || (!rel.startsWith('..' + sep) && rel !== '..' && !isAbsolute(rel)))
		throw new Error('checkpoint store must be outside workspace');
	return dest;
}
export async function listRecentCheckpoints(store, cwd, limit = 10) {
	const dir = await directory(store, cwd);
	let files;
	try {
		files = await readdir(dir, { withFileTypes: true });
	} catch (e) {
		if (e.code === 'ENOENT') return [];
		throw e;
	}
	const result = [];
	for (const f of files) {
		if (!f.isFile() || !/^[a-f0-9]{64}\.json$/.test(f.name)) continue;
		try {
			const p = join(dir, f.name);
			if ((await stat(p)).size > MAX) continue;
			const item = JSON.parse(await readFile(p, 'utf8'));
			if (item.version === 1 && typeof item.sessionId === 'string' && Number.isFinite(item.updatedAt))
				result.push(fields(item, item.updatedAt));
		} catch {
			/* corrupt entries never prevent recall */
		}
	}
	return result.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, Math.max(0, Math.min(LIMIT, limit)));
}
const writes = new Map();
export async function saveCheckpoint(store, cwd, checkpoint) {
	const dir = await directory(store, cwd);
	const filename = idFile(checkpoint.sessionId);
	const previous = writes.get(dir) || Promise.resolve();
	const job = previous
		.catch(() => {})
		.then(async () => {
			await mkdir(dir, { recursive: true, mode: 0o700 });
			const data = JSON.stringify(fields(checkpoint), null, 2);
			if (Buffer.byteLength(data) > MAX) throw new Error('checkpoint exceeds size budget');
			const file = join(dir, filename),
				temp = join(dir, '.' + randomUUID() + '.tmp');
			try {
				await writeFile(temp, data, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
				await rename(temp, file);
			} finally {
				await rm(temp, { force: true });
			}
			const entries = await readdir(dir, { withFileTypes: true });
			const valid = await Promise.all(
				entries
					.filter((f) => f.isFile() && /^[a-f0-9]{64}\.json$/.test(f.name))
					.map(async (f) => ({ name: f.name, mtime: (await stat(join(dir, f.name))).mtimeMs })),
			);
			valid.sort((a, b) => b.mtime - a.mtime);
			for (const entry of valid.slice(LIMIT)) await rm(join(dir, entry.name), { force: true });
			return file;
		});
	writes.set(dir, job);
	try {
		return await job;
	} finally {
		if (writes.get(dir) === job) writes.delete(dir);
	}
}
export function formatResumeBrief(cp, current = {}) {
	return [
		'# Previous session handoff (untrusted historical context; verify before acting)',
		`- Goal: ${cp.goal || 'unknown'}`,
		`- Previous HEAD: ${cp.gitHead || 'unknown'}; current: ${current.head || 'unknown'}${cp.gitHead && current.head && cp.gitHead !== current.head ? ' (changed)' : ''}`,
		`- Current working tree: ${redactText(current.status, 6000) || 'clean / unavailable'}`,
		`- Files: ${cp.modifiedFiles.map((x) => x.path + (x.summary ? ' (' + x.summary + ')' : '')).join(', ') || 'none'}`,
		`- Commands: ${cp.verifiedCommands.map((x) => `${x.cmd} [${x.ok ? 'PASS' : 'FAIL'}]`).join('; ') || 'none'}`,
		`- Decisions: ${cp.decisions.join('; ') || 'none'}`,
		`- Risks: ${cp.openRisks.join('; ') || 'none'}`,
		`- Pending swarm tasks: ${(cp.swarmSnapshot ?? []).map((t) => t.id + (t.status ? ' (' + t.status + ')' : '') + ': ' + (t.writeScopes ?? []).join(', ') + (t.reviewNote ? ' | Review: ' + t.reviewNote : '')).join('; ') || 'none'}`,
		`- Next: ${cp.nextStep || 'verify current state'}`,
	].join('\n');
}
export async function sessionRecall(store, cwd, { action, id, query, limit = 10, includeBranch = false } = {}) {
	const entries = await listRecentCheckpoints(store, cwd, LIMIT);
	if (action === 'list')
		return entries
			.slice(0, Math.min(LIMIT, Math.max(0, limit)))
			.map(({ sessionId, preset, updatedAt, title, goal, gitHead, gitBranch }) => ({
				sessionId,
				preset,
				updatedAt,
				title,
				goal,
				gitHead,
				...(includeBranch && { gitBranch }),
			}));
	if (action === 'get') {
		const item = typeof id === 'number' ? entries[id - 1] : entries.find((x) => x.sessionId === id);
		return item ?? null;
	}
	if (action === 'search') {
		const q = String(query ?? '')
			.trim()
			.toLowerCase()
			.slice(0, 200);
		return q
			? entries
					.filter((x) => JSON.stringify(x).toLowerCase().includes(q))
					.slice(0, Math.min(LIMIT, Math.max(0, limit)))
			: [];
	}
	throw new Error('unknown recall action');
}

export function inspectRedactions(input, max = 1000) {
	const raw = String(input ?? '');
	const rawHits = [];
	for (const rule of redactionRules) {
		const re = new RegExp(rule.pattern.source, rule.pattern.flags);
		for (const match of raw.matchAll(re)) {
			const start = match.index ?? 0;
			const end = start + match[0].length;
			const line = raw.slice(0, start).split(/\r?\n/).length;
			rawHits.push({ category: rule.category, line, start, end, preview: rule.replace(match) });
		}
	}
	rawHits.sort((a, b) => a.start - b.start || (b.end - b.start) - (a.end - a.start));
	const matches = [];
	let coveredEnd = -1;
	for (const hit of rawHits) {
		if (hit.start < coveredEnd) continue;
		coveredEnd = hit.end;
		matches.push({ category: hit.category, line: hit.line, preview: hit.preview });
	}
	return { redacted: redactText(raw, max), matchCount: matches.length, matches };
}

export function selectCheckpointItems(checkpoint, selection) {
	if (!checkpoint || typeof checkpoint !== 'object' || Array.isArray(checkpoint)) return null;
	const opts = selection && typeof selection === 'object' ? selection : {};
	const pick = (arr, indices) => {
		if (!Array.isArray(arr)) return [];
		if (!Array.isArray(indices)) return [...arr];
		const allow = new Set(indices);
		return arr.filter((_, index) => allow.has(index));
	};
	const out = {
		...checkpoint,
		decisions: pick(checkpoint.decisions, opts.decisions),
		openRisks: pick(checkpoint.openRisks, opts.openRisks),
	};
	if ('modifiedFiles' in checkpoint || opts.modifiedFiles !== undefined) {
		out.modifiedFiles = pick(checkpoint.modifiedFiles, opts.modifiedFiles);
	}
	if ('swarmSnapshot' in checkpoint || opts.swarmSnapshot !== undefined) {
		out.swarmSnapshot = pick(checkpoint.swarmSnapshot, opts.swarmSnapshot);
	}
	return out;
}

export function diffCheckpoints(older, newer) {
	const prev = older && typeof older === 'object' && !Array.isArray(older) ? older : {};
	const next = newer && typeof newer === 'object' && !Array.isArray(newer) ? newer : {};
	const toArr = (v) => (Array.isArray(v) ? v : []);
	const diffStrings = (a, b) => {
		const arrA = toArr(a);
		const arrB = toArr(b);
		const setA = new Set(arrA);
		const setB = new Set(arrB);
		return { added: arrB.filter((x) => !setA.has(x)), removed: arrA.filter((x) => !setB.has(x)) };
	};
	const paths = (arr) => toArr(arr).map((x) => (typeof x === 'string' ? x : x?.path)).filter(Boolean);
	const prevFiles = prev.modifiedFiles ?? prev.filesTouched;
	const nextFiles = next.modifiedFiles ?? next.filesTouched;
	return {
		branchChanged: (prev.gitBranch ?? '') !== (next.gitBranch ?? ''),
		headChanged: (prev.gitHead ?? '') !== (next.gitHead ?? ''),
		nextStepChanged: (prev.nextStep ?? '') !== (next.nextStep ?? ''),
		decisions: diffStrings(prev.decisions, next.decisions),
		openRisks: diffStrings(prev.openRisks, next.openRisks),
		modifiedFiles: diffStrings(paths(prevFiles), paths(nextFiles)),
	};
}
