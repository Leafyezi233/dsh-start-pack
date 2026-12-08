import { join } from 'node:path';
import { homedir } from 'node:os';
import { migrateDotArchive, rollbackDotMigration } from '../lib/dot-migration.js';

function nextValue(argv, index, flag) {
	const value = argv[index + 1];
	if (!value || value.startsWith('-')) throw new Error(`Missing value for ${flag}`);
	return value;
}

function parseArgs(argv) {
	const out = { dryRun: false, dshHome: process.env.DSH_HOME || join(homedir(), '.dsh'), rollback: null };
	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i];
		if (arg === '--dry-run') out.dryRun = true;
		else if (arg === '--dsh-home') { out.dshHome = nextValue(argv, i, arg); i++; }
		else if (arg === '--rollback') { out.rollback = nextValue(argv, i, arg); i++; }
		else throw new Error(`Unknown or incomplete argument: ${arg}`);
	}
	return out;
}

const args = parseArgs(process.argv.slice(2));
const directory = join(args.dshHome, 'powerpack', 'dot');

if (args.rollback) {
	const result = await rollbackDotMigration({ backupDir: args.rollback, directory, dryRun: args.dryRun });
	console.log(JSON.stringify(result, null, 2));
} else {
	const result = await migrateDotArchive({ directory, dryRun: args.dryRun });
	console.log(JSON.stringify(result, null, 2));
}
