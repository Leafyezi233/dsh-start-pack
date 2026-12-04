import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const file = new URL('lib/client.js', root);
const contents = readFileSync(file, 'utf8');
const start = '// BEGIN GENERATED ASSISTANT PIXEL ASSETS';
const end = '// END GENERATED ASSISTANT PIXEL ASSETS';
const pattern = /\/\/ BEGIN GENERATED ASSISTANT PIXEL ASSETS[\s\S]*?\/\/ END GENERATED ASSISTANT PIXEL ASSETS/u;
if (!pattern.test(contents)) throw new Error('Missing the assistant asset block');
const entries = Object.fromEntries(Object.entries({
  idle: 'idle.png', thinking: 'thinking.png', happy: 'happy.png', still: 'still.png',
}).map(([pose, name]) => [
  pose,
  'data:image/' + name.split('.').at(-1) + ';base64,' +
    readFileSync(new URL('assets/assistant-avatar/' + name, root)).toString('base64'),
]));
const next = contents.replace(pattern, () =>
  start + '\nconst assistantPixelArt = Object.freeze(' + JSON.stringify(entries, null, 2) + ');\n' + end);
if (process.argv.includes('--write')) {
  if (next !== contents) writeFileSync(file, next);
} else if (next !== contents) {
  console.error('Run npm run avatars:write to refresh embedded assistant avatars.');
  process.exitCode = 1;
}
