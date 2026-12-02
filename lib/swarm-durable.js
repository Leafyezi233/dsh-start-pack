import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, realpathSync, lstatSync, writeFileSync, renameSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve, relative, dirname, basename, isAbsolute, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
// Compatibility fallback for hosts which reject extension events. This is
// plugin metadata outside the workspace, not a filesystem provider or sandbox.
const MAX = 512 * 1024;
const hash = (s) => createHash('sha256').update(s).digest('hex');
function future(p) {
	const suffix = [];
	let at = resolve(p);
	while (true) {
		try {
			return join(realpathSync(at), ...suffix);
		} catch (e) {
			if (e.code !== 'ENOENT') throw e;
			const parent = dirname(at);
			if (parent === at) throw e;
			suffix.unshift(basename(at));
			at = parent;
		}
	}
}
function inside(root, path) {
	const r = relative(root, path);
	return r === '' || (!isAbsolute(r) && r !== '..' && !r.startsWith('..' + sep));
}
function address(store, agent) {
	const cwd = agent.session.header?.cwd;
	if (!cwd) throw new Error('missing workspace');
	let root;
	try {
		root = execFileSync('git', ['-C', cwd, 'rev-parse', '--show-toplevel'], {
			encoding: 'utf8',
			timeout: 1500,
			stdio: ['ignore', 'pipe', 'ignore'],
		}).trim();
	} catch {
		root = cwd;
	}
	root = realpathSync(root);
	const dir = future(join(store, 'swarm-state', hash(root).slice(0, 24)));
	if (inside(root, dir)) throw new Error('board store must remain outside workspace');
	return { root, dir, path: join(dir, hash(agent.session.id) + '.json') };
}
export function readDurableSwarm(store, agent) {
	try {
		const { path } = address(store, agent),
			st = lstatSync(path);
		if (!st.isFile() || st.isSymbolicLink() || st.size > MAX) throw new Error('invalid board file');
		const data = JSON.parse(readFileSync(path, 'utf8'));
		if (data.owner !== agent.session.id || data.state?.version !== 1) throw new Error('invalid board identity');
		return data.state;
	} catch (e) {
		if (e.code === 'ENOENT') return null;
		throw e;
	}
}
export function writeDurableSwarm(store, agent, state) {
	const { root, dir, path } = address(store, agent),
		body = JSON.stringify({ owner: agent.session.id, state });
	if (Buffer.byteLength(body) > MAX) throw new Error('board state exceeds budget');
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	if (inside(root, realpathSync(dir))) throw new Error('board store moved into workspace');
	const tmp = join(dir, '.' + randomUUID() + '.tmp');
	try {
		writeFileSync(tmp, body, { encoding: 'utf8', flag: 'wx', mode: 0o600 });
		renameSync(tmp, path);
	} finally {
		rmSync(tmp, { force: true });
	}
}
