import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';

const defaultDotDir = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'powerpack', 'dot');
const bindingPattern = /^(?:state|replacement-[0-9a-f-]+|reserved-replacement-[0-9a-f-]+|ready-[0-9a-f-]+)\.json$/i;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readJsonSafe(filePath) {
	const raw = await readFile(filePath, 'utf8');
	const parsed = JSON.parse(raw);
	if (!parsed || typeof parsed !== 'object' || typeof parsed.dotSessionId !== 'string' || !uuidPattern.test(parsed.dotSessionId)) {
		throw new Error(`Corrupt Dot binding file: ${basename(filePath)}`);
	}
	return parsed;
}

export async function inspectDotStore(directory = defaultDotDir()) {
	const dir = resolve(directory);
	let entries;
	try {
		entries = await readdir(dir, { withFileTypes: true });
	} catch (error) {
		if (error.code === 'ENOENT') {
			return { directory: dir, status: 'empty', bindingFiles: [], activeSessionId: null, hasMemory: false, memoryBytes: 0 };
		}
		throw error;
	}
	const bindingFiles = entries
		.filter((entry) => entry.isFile() && bindingPattern.test(entry.name))
		.map((entry) => entry.name)
		.sort();
	let activeSessionId = null;
	for (const file of bindingFiles) {
		const parsed = await readJsonSafe(join(dir, file));
		if (file === 'state.json') activeSessionId = parsed.dotSessionId;
	}
	let hasMemory = false;
	let memoryBytes = 0;
	try {
		const info = await stat(join(dir, 'memory.md'));
		if (info.isFile()) {
			hasMemory = true;
			memoryBytes = info.size;
		}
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
	const backupDir = join(root, `backup-${stamp}-${randomUUID().slice(0, 8)}`);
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
	await mkdir(backupDir, { recursive: true, mode: 0o700 });
	for (const file of inspection.bindingFiles) {
		await copyFile(join(inspection.directory, file), join(backupDir, file));
	}
	if (inspection.hasMemory) {
		await copyFile(join(inspection.directory, 'memory.md'), join(backupDir, 'memory.md'));
	}
	const manifest = {
		version: 1,
		createdAt: new Date().toISOString(),
		sourceDirectory: inspection.directory,
		activeSessionId: inspection.activeSessionId,
		bindingFiles: inspection.bindingFiles,
		hasMemory: inspection.hasMemory,
	};
	await writeFile(join(backupDir, 'migration-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
	for (const file of inspection.bindingFiles) {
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

export async function rollbackDotMigration({ backupDir, directory } = {}) {
	if (!backupDir) throw new Error('backupDir is required for rollback');
	const source = resolve(backupDir);
	const manifest = JSON.parse(await readFile(join(source, 'migration-manifest.json'), 'utf8'));
	if (!manifest || manifest.version !== 1 || !Array.isArray(manifest.bindingFiles)) {
		throw new Error('Invalid Dot migration manifest');
	}
	const targetDir = resolve(directory || manifest.sourceDirectory);
	await mkdir(targetDir, { recursive: true, mode: 0o700 });
	for (const file of manifest.bindingFiles) {
		if (!bindingPattern.test(file)) throw new Error(`Refusing to restore unexpected file: ${file}`);
		await readJsonSafe(join(source, file));
		await copyFile(join(source, file), join(targetDir, file));
	}
	return {
		restored: true,
		targetDirectory: targetDir,
		restoredFiles: manifest.bindingFiles,
	};
}
