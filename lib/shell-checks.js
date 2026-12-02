import { redactText } from './cross-session.js';

export function shellCommand(args = {}) {
	return args.command ?? args.cmd ?? args.script ?? '';
}

// Recognize simple command lines only. Unknown syntax is treated as a possible
// mutation. This classifier never authorizes an unconfined shell.
function words(command) {
	if (typeof command !== 'string' || /[\r\n\0]/u.test(command)) return [];
	const tokens = command.trim().match(/'[^']*'|"[^"$`\\]*"|[\w./:@%+,=*-]+|\S+/gu) ?? [];
	if (tokens.some((token) => !/^(?:'[^']*'|"[^"$`\\]*"|[\w./:@%+,=*-]+)$/u.test(token))) return [];
	// Spaces must separate tokens. Concatenation can change the literal command.
	if (
		tokens.length &&
		command
			.trim()
			.split(/[\t ]+/u)
			.join(' ') !==
			tokens
				.join(' ')
				.split(/[\t ]+/u)
				.join(' ')
	)
		return [];
	return tokens.map((token) => token.replace(/^(['"])(.*)\1$/u, '$2'));
}

function searchOperands(tokens) {
	const [program, ...args] = tokens;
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

export function searchPaths(command) {
	const operands = searchOperands(words(command));
	return operands?.length ? operands.slice(1) : undefined;
}

export function readOnlyShell(command) {
	const [program, verb, ...tail] = words(command);
	if (searchPaths(command)) return true;
	if (['ls', 'pwd', 'cat', 'head', 'tail', 'wc', 'stat'].includes(program)) return true;
	return (
		program === 'git' &&
		['status', 'diff', 'log', 'show', 'rev-parse', 'ls-files'].includes(verb) &&
		!tail.some((arg) => /^--(?:output|ext-diff|textconv|exec|pager)(?:=|$)/u.test(arg))
	);
}

export function verificationCommand(command) {
	const [program, verb, ...args] = words(command);
	if (program === 'node') return verb === '--test';
	if (program === 'tsc') return [verb, ...args].includes('--noEmit');
	if (program === 'go' || program === 'cargo') return verb === 'test';
	if (['pytest', 'vitest', 'jest'].includes(program)) return true;
	if (!['npm', 'pnpm', 'yarn', 'bun'].includes(program)) return false;
	const task = verb === 'run' || verb === 'run-script' ? args[0] : verb;
	return /^(?:test(?::[\w-]+)?|lint|typecheck|type-check|vitest|jest)$/u.test(task ?? '');
}

export async function runScopedVerification(agent, command, signal) {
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
	const spec = shell.resolve({
		command,
		workdir: session.header.cwd,
		timeoutMs: 60_000,
		stdoutMaxBytes: 8192,
		signal,
		sandboxPolicy: { ...policy, mode: 'read-only', additionalWritableRoots: [] },
	});
	if (spec.sandboxPolicy?.mode !== 'read-only') throw new Error('Native read-only shell policy unavailable');
	const result = await (await shell.execute(spec)).result();
	return {
		exitCode: result.exitCode,
		ok: result.exitCode === 0 && !result.aborted && !result.timedOut && !result.sandbox?.denied,
		stdout: redactText(result.stdout?.text ?? result.stdout, 2000),
		stderr: redactText(result.stderr?.text ?? result.stderr, 2000),
	};
}
