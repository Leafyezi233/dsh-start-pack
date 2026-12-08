import { randomUUID } from 'node:crypto';
import { chmod, copyFile, lstat, mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const defaultDotDir = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'powerpack', 'dot');
const uuidBody = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const bindingPattern = new RegExp(`^(?:state|(?:replacement|reserved-replacement|ready)-${uuidBody})\\.json$`, 'i');
const uuidPattern = new RegExp(`^${uuidBody}$`, 'i');

async function assertNotSymlink(filePath, expectedKind = 'any') {
	const info = await lstat(filePath);
	if (info.isSymbolicLink()) throw new Error(`Refusing symlink in Dot store: ${basename(filePath)}`);
	if (expectedKind === 'file' && !info.isFile()) throw new Error(`Expected regular file: ${basename(filePath)}`);
	if (expectedKind === 'dir' && !info.isDirectory()) throw new Error(`Expected directory: ${basename(filePath)}`);
	return info;
}

async function readJsonSafe(filePath) {
	await assertNotSymlink(filePath, 'file');
	const raw = await readFile(filePath, 'utf8');
	const parsed = JSON.parse(raw);
	if (!parsed || typeof parsed !== 'object' || typeof parsed.dotSessionId !== 'string' || !uuidPattern.test(parsed.dotSessionId)) {
		throw new Error(`Corrupt Dot binding file: ${basename(filePath)}`);
	}
	return parsed;
}

async function copyFileAtomic(src, dest) {
	await assertNotSymlink(src, 'file');
	try {
		await assertNotSymlink(dest, 'file');
	} catch (error) {
		if (error.code !== 'ENOENT') throw error;
	}
	const temp = `${dest}.${randomUUID()}.tmp`;
	try {
		await copyFile(src, temp);
		await chmod(temp, 0o600);
		await rename(temp, dest);
	} finally {
		await rm(temp, { force: true });
	}
}

export async function inspectDotStore(directory = defaultDotDir()) {
	const dir = resolve(directory);
	let entries;
	try {
		await assertNotSymlink(dir, 'dir');
		entries = await readdir(dir, { withFileTypes: true });
	} catch (error) {
		if (error.code === 'ENOENT') {
			return { directory: dir, status: 'empty', bindingFiles: [], activeSessionId: null, hasMemory: false, memoryBytes: 0 };
		}
		throw error;
	}
	const bindingFiles = entries
		.filter((entry) => !entry.isSymbolicLink() && entry.isFile() && bindingPattern.test(entry.name))
		.map((entry) => entry.name)
		.sort();
	for (const entry of entries) {
		if (entry.isSymbolicLink() && (bindingPattern.test(entry.name) || entry.name.toLowerCase() === 'memory.md')) {
			throw new Error(`Refusing symlink in Dot store: ${entry.name}`);
		}
	}
	let activeSessionId = null;
	for (const file of bindingFiles) {
		const parsed = await readJsonSafe(join(dir, file));
		if (file.toLowerCase() === 'state.json') activeSessionId = parsed.dotSessionId;
	}
	let hasMemory = false;
	let memoryBytes = 0;
	try {
		const info = await assertNotSymlink(join(dir, 'memory.md'), 'file');
		hasMemory = true;
		memoryBytes = info.size;
	} catch (error) {
		if (error.code !== 'ENOENT') throw error;
	}
	return {
		directory: dir,
		status: bindingFiles.length ? 'has-bindings' : 'empty',
		bindingFiles,
		activeSessionId,
		hasMemory,
		memoryBytes,
	};
}

export async function migrateDotArchive({ directory = defaultDotDir(), backupRoot, dryRun = false } = {}) {
	const inspection = await inspectDotStore(directory);
	if (inspection.status === 'empty') {
		return { ...inspection, migrated: false, dryRun, backupDir: null, preservedMemory: inspection.hasMemory };
	}
	const root = resolve(backupRoot || join(inspection.directory, 'migrations'));
	const stamp = new Date().toISOString().replace(/[:.]/g, '-');
	const tag = `backup-${stamp}-${randomUUID().slice(0, 8)}`;
	const backupDir = join(root, tag);
	if (dryRun) {
		return {
			...inspection,
			migrated: false,
			dryRun: true,
			backupDir,
			wouldResetFiles: inspection.bindingFiles,
			preservedMemory: inspection.hasMemory,
		};
	}
	await mkdir(root, { recursive: true, mode: 0o700 });
	await assertNotSymlink(root, 'dir');
	const stagingDir = join(root, `.${tag}.staging`);
	await mkdir(stagingDir, { mode: 0o700 });
	try {
		for (const file of inspection.bindingFiles) {
			await copyFileAtomic(join(inspection.directory, file), join(stagingDir, file));
		}
		if (inspection.hasMemory) {
			await copyFileAtomic(join(inspection.directory, 'memory.md'), join(stagingDir, 'memory.md'));
		}
		const manifest = {
			version: 1,
			createdAt: new Date().toISOString(),
			activeSessionId: inspection.activeSessionId,
			bindingFiles: inspection.bindingFiles,
			hasMemory: inspection.hasMemory,
		};
		await writeFile(join(stagingDir, 'migration-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
		await rename(stagingDir, backupDir);
	} catch (error) {
		await rm(stagingDir, { recursive: true, force: true });
		throw error;
	}
	// Delete state.json first so a crash mid-cleanup never leaves state.json pointing at an incomplete chain.
	const deleteOrder = [
		...inspection.bindingFiles.filter((f) => f.toLowerCase() === 'state.json'),
		...inspection.bindingFiles.filter((f) => f.toLowerCase() !== 'state.json'),
	];
	for (const file of deleteOrder) {
		await rm(join(inspection.directory, file), { force: true });
	}
	return {
		...inspection,
		migrated: true,
		dryRun: false,
		backupDir,
		resetFiles: inspection.bindingFiles,
		preservedMemory: inspection.hasMemory,
	};
}

export async function rollbackDotMigration({ backupDir, directory, dryRun = false } = {}) {
	if (!backupDir) throw new Error('backupDir is required for rollback');
	if (!directory) throw new Error('Explicit target directory is required for rollback');
	const source = resolve(backupDir);
	const targetDir = resolve(directory);
	await assertNotSymlink(source, 'dir');
	const manifestPath = join(source, 'migration-manifest.json');
	await assertNotSymlink(manifestPath, 'file');
	const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
	if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.bindingFiles)) {
		throw new Error('Invalid Dot migration manifest');
	}
	// Pre-validate every backup binding file before mutating targetDir.
	for (const file of manifest.bindingFiles) {
		if (typeof file !== 'string' || !bindingPattern.test(file)) {
			throw new Error(`Refusing to restore unexpected file: ${String(file)}`);
		}
		await readJsonSafe(join(source, file));
	}
	if (dryRun) {
		return { restored: false, dryRun: true, targetDirectory: targetDir, wouldRestoreFiles: manifest.bindingFiles };
	}
	await mkdir(targetDir, { recursive: true, mode: 0o700 });
	await assertNotSymlink(targetDir, 'dir');
	// Remove any post-migration binding files so old and new chains never mix.
	const existing = await readdir(targetDir, { withFileTypes: true });
	for (const entry of existing) {
		if (entry.isSymbolicLink() && bindingPattern.test(entry.name)) {
			throw new Error(`Refusing symlink in target Dot store: ${entry.name}`);
		}
		if (entry.isFile() && bindingPattern.test(entry.name)) {
			await rm(join(targetDir, entry.name), { force: true });
		}
	}
	// Restore non-state files first, then state.json last so active binding appears atomically.
	const restoreOrder = [
		...manifest.bindingFiles.filter((f) => f.toLowerCase() !== 'state.json'),
		...manifest.bindingFiles.filter((f) => f.toLowerCase() === 'state.json'),
	];
	for (const file of restoreOrder) {
		await copyFileAtomic(join(source, file), join(targetDir, file));
	}
	return {
		restored: true,
		dryRun: false,
		targetDirectory: targetDir,
		restoredFiles: manifest.bindingFiles,
	};
}
