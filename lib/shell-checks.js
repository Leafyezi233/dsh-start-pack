import { randomUUID } from 'node:crypto';
import { mkdir, realpath, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { redactText } from './cross-session.js';

export function shellCommand(args = {}) {
	return args.command ?? args.cmd ?? args.script ?? '';
}

// Recognize simple command lines only. Unknown syntax is treated as a possible
// mutation. This classifier never authorizes an unconfined shell.
function words(command, { platform = process.platform } = {}) {
	if (typeof command !== 'string' || /[\r\n\0$`]/u.test(command)) return [];
	const text = command.trim();
	const isWin = platform === 'win32';
	// POSIX shells strip unquoted backslashes; keep POSIX strictly fail-closed against unquoted \.
	// On Windows, allow path backslashes only on non-flag unquoted tokens and inside double-quoted paths.
	const token = isWin
		? /(?:(?<option>--(?:dir|prefix|filter|workspace)=)?(?<quoted>'[^']*'|"(?:[^"\\]|\\[^\r\n])*")|(?![-])(?:[\w./:@%+,=*]+(?:\\[\w./:@%+,=*-]+)*)|-[\w./:@%+,=*-]*)(?=[ \t]|$)/uy
		: /(?:(?<option>--(?:dir|prefix|filter|workspace)=)?(?<quoted>'[^']*'|"(?:[^"\\]|\\")*")|[\w./:@%+,=*-]+)(?=[ \t]|$)/uy;
	const tokens = [];
	for (let offset = 0; offset < text.length;) {
		token.lastIndex = offset;
		const match = token.exec(text);
		if (!match) return [];
		const { option = '', quoted } = match.groups;
		if (quoted === undefined) {
			tokens.push(match[0]);
		} else {
			const inner = quoted.slice(1, -1);
			if (isWin && quoted.startsWith('"') && /\\$/u.test(inner)) return [];
			tokens.push(option + (quoted.startsWith('"') ? inner.replace(/\\"/g, '"') : inner));
		}
		offset = token.lastIndex;
		while (text[offset] === ' ' || text[offset] === '\t') offset++;
	}
	return tokens;
}

function normalizeProgram(program) {
	if (typeof program !== 'string' || /[/\\]/u.test(program)) return '';
	return program.toLowerCase().replace(/\.(?:exe|cmd|bat)$/u, '');
}

function hasMutatingFlag(args, pattern) {
	return args.some((arg) => pattern.test(arg));
}

function searchOperands(tokens) {
	const [rawProgram, ...args] = tokens;
	const program = normalizeProgram(rawProgram);
	if (!['rg', 'grep'].includes(program)) return undefined;
	const operands = [];
	let flags = true;
	for (const arg of args) {
		if (flags && arg === '--') {
			flags = false;
		} else if (!flags || !arg.startsWith('-')) {
			operands.push(arg);
		} else if (
			!/^(?:-[HinlvcwFExsSIAur]+|--(?:line-number|no-heading|ignore-case|fixed-strings|files-with-matches|word-regexp|hidden|count|color=never))$/u.test(
				arg,
			)
		) {
			return undefined;
		}
	}
	return operands;
}

export function searchPaths(command, options) {
	const operands = searchOperands(words(command, options));
	return operands?.length ? operands.slice(1) : undefined;
}

export function readOnlyShell(command, options) {
	const [rawProgram, verb, ...tail] = words(command, options);
	const program = normalizeProgram(rawProgram);
	if (searchPaths(command, options)) return true;
	if (['ls', 'pwd', 'cat', 'head', 'tail', 'wc', 'stat'].includes(program)) return true;
	return (
		program === 'git' &&
		['status', 'diff', 'log', 'show', 'rev-parse', 'ls-files'].includes(verb) &&
		!tail.some((arg) => /^--(?:output|ext-diff|textconv|exec|pager)(?:=|$)/u.test(arg))
	);
}

const workspaceOptions = new Set(['-C', '--dir', '--prefix', '--filter', '-F', '-w', '--workspace']);

function isReadOnlyLintOrCheck(tool, args) {
	if (tool === 'ruff') {
		const [sub, ...rest] = args;
		return sub === 'check' && !hasMutatingFlag(
			rest,
			/^(?:--fix(?:-only)?(?:=|$)|--unsafe-fixes(?:=|$)|--add-noqa(?:=|$)|-o(?:$|.)|--output-file(?:=|$)|--cache-dir(?:=|$))/u,
		);
	}
	if (tool === 'eslint')
		return !hasMutatingFlag(
			args,
			/^(?:--fix(?:-dry-run|-type)?(?:=|$)|-o(?:$|.)|--output-file(?:=|$)|--cache(?:=|$)|--cache-location(?:=|$)|--cache-file(?:=|$))/u,
		);
	if (tool === 'mypy')
		return !hasMutatingFlag(
			args,
			/^(?:--install-types(?:=|$)|--cache-dir(?:=|$)|--junit-xml(?:=|$)|--(?:html|txt|xml|cobertura-xml|linecount|linecoverage|any-exprs|xslt-html)-report(?:=|$))/u,
		);
	return false;
}

export function verificationCommand(command, options) {
	const [rawProgram, ...args] = words(command, options);
	const program = normalizeProgram(rawProgram);
	const [verb, subProgram, ...tail] = args;
	if (program === 'node') return verb === '--test';
	if (program === 'tsc') return args.includes('--noEmit');
	if (program === 'go' || program === 'cargo') return verb === 'test';
	if (program === 'dotnet') {
		const rest = args.slice(1);
		return verb === 'test' && rest.includes('--no-build') && !hasMutatingFlag(
			rest,
			/^(?:-o(?:$|.)|--output(?:=|$)|-r(?:$|.)|--results-directory(?:=|$)|--logger(?:=|$)|--diag(?:=|$)|--artifacts-path(?:=|$)|--collect(?:=|$))/u,
		);
	}
	if (program === 'python' || program === 'python3')
		return verb === '-m' && ['pytest', 'unittest'].includes(subProgram);
	if (program === 'py') {
		const offset = /^-\d+(?:\.\d+)?(?:-(?:32|64))?$/u.test(verb ?? '') ? 1 : 0;
		return args[offset] === '-m' && ['pytest', 'unittest'].includes(args[offset + 1]);
	}
	if (isReadOnlyLintOrCheck(program, args)) return true;
	if (program === 'npx') {
		const tool = normalizeProgram(subProgram);
		return verb === '--no-install' && (['vitest', 'jest'].includes(tool) ||
			(tool === 'tsc' && tail.includes('--noEmit')) ||
			isReadOnlyLintOrCheck(tool, tail));
	}
	if (['pytest', 'vitest', 'jest'].includes(program)) return true;
	if (!['npm', 'pnpm', 'yarn', 'bun'].includes(program)) return false;
	let index = 0;
	while (index < args.length) {
		const option = args[index];
		if (workspaceOptions.has(option) || (program === 'yarn' && option === 'workspace')) {
			if (!args[index + 1] || args[index + 1].startsWith('-')) return false;
			index += 2;
		} else if (/^(?:--dir|--prefix|--filter|--workspace)=.+$/u.test(option)) index++;
		else break;
	}
	if (['run', 'run-script'].includes(args[index])) index++;
	return /^(?:test(?::[\w:-]+)?|lint(?::[\w:-]+)?|typecheck|type-check|vitest|jest)$/u.test(args[index] ?? '');
}

function verifyTempEnvironment(dir) {
	const cache = 'cache_dir=' + join(dir, 'pytest');
	// Pytest parses PYTEST_ADDOPTS with shlex, including on Windows.
	const cacheOption = /[\s"'\\]/u.test(cache) ? "'" + cache.replaceAll("'", "'\"'\"'") + "'" : cache;
	return {
		TMPDIR: dir, TMP: dir, TEMP: dir, GOCACHE: join(dir, 'gocache'),
		CARGO_TARGET_DIR: join(dir, 'cargo'), PYTEST_ADDOPTS: '-o ' + cacheOption,
	};
}

async function canonicalTarget(path) {
	try { return await realpath(path); }
	catch (error) {
		const parent = dirname(path);
		if (error.code !== 'ENOENT' || parent === path) throw error;
		return join(await canonicalTarget(parent), basename(path));
	}
}

function assertTempOutside(cwd, target) {
	const path = relative(cwd, target);
	if (!isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep))
		throw new Error('Verification temp directory must be outside the workspace');
}

export async function runScopedVerification(agent, command, signal, { useTempDir = false } = {}) {
	if (!verificationCommand(command)) throw new Error('Use a supported test or type-check command');
	const session = agent.session;
	const shell = agent.ctx.get('shell');
	const policy = agent.ctx.get('sandboxPolicy')?.resolve?.({ session, mode: 'read-only' });
	if (
		!policy ||
		!shell?.sandboxMode ||
		typeof shell.resolve !== 'function' ||
		typeof shell.execute !== 'function'
	) {
		throw new Error('Native sandboxed shell unavailable');
	}
	let tempDir;
	try {
		let realTempDir;
		if (useTempDir) {
			const cwd = await realpath(session.header.cwd);
			const base = await canonicalTarget(resolve(process.env.DSH_HOME || join(homedir(), '.dsh'), 'powerpack', 'verify-tmp'));
			assertTempOutside(cwd, base);
			await mkdir(base, { recursive: true, mode: 0o700 });
			const candidate = join(base, randomUUID());
			await mkdir(candidate, { mode: 0o700 });
			tempDir = candidate;
			realTempDir = await realpath(tempDir);
			assertTempOutside(cwd, realTempDir);
		}
		const spec = shell.resolve({
			command,
			workdir: session.header.cwd,
			timeoutMs: 60_000,
			stdoutMaxBytes: 8192,
			signal,
			sandboxPolicy: { ...policy, mode: 'read-only', additionalWritableRoots: realTempDir ? [realTempDir] : [] },
			...(realTempDir && { env: verifyTempEnvironment(realTempDir) }),
		});
		if (spec.sandboxPolicy?.mode !== 'read-only') throw new Error('Native read-only shell policy unavailable');
		const result = await (await shell.execute(spec)).result();
		const ok = result.exitCode === 0 && !result.aborted && !result.timedOut && !result.sandbox?.denied;
		const stdout = result.stdout?.text ?? result.stdout;
		const stderr = result.stderr?.text ?? result.stderr;
		const permissionDenied = result.sandbox?.denied === true ||
			/(?:\bEROFS\b|read-only file system|\bEACCES\b|\bEPERM\b|permission denied)/iu.test((stdout ?? '') + '\n' + (stderr ?? ''));
		// A failed write with a temp root may still be a write into the workspace.
		// Never infer that the host disabled temp writes or suggest weaker isolation.
		const hint = !ok && !result.aborted && !result.timedOut && permissionDenied && (useTempDir
			? 'The check hit a permission error with useTempDir: true. The workspace remains read-only. Stop retrying here and report the blocked operation so it can be checked after writer leases close.'
			: 'The check hit a permission error in read-only mode. If the blocked write only needs temporary cache space, retry swarm_board(action="verify") with useTempDir: true.');
		return {
			exitCode: result.exitCode, ok,
			stdout: redactText(stdout, 2000), stderr: redactText(stderr, 2000),
			...(hint && { hint }),
		};
	} finally {
		if (tempDir) await rm(tempDir, { recursive: true, force: true }).catch(() => {});
	}
}
