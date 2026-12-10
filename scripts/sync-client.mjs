import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('lib/client.js', root);
const fragments = [
  '00-host-adapter', '01-i18n-theme', '02-styles', '03-status-settings', '04-sidechat',
  '05-modes-dot-nav', '06-dot-rail-hud', '07-entry',
];

export function syncClient({ write = false } = {}) {
  const body = fragments.map(fragment =>
    readFileSync(new URL(`client/${fragment}.js`, root), 'utf8').replace(/\r\n/g, '\n')
  ).join('');
  const next = "window.__ModuleLoader__.load({\n\tid: '@local/dsh-powerpack',\n\tfactory(require) {\n" + body + '\t},\n});\n';
  if (write) writeFileSync(output, next);
  else if (readFileSync(output, 'utf8').replace(/\r\n/g, '\n') !== next)
    throw new Error('Run npm run client:write to refresh lib/client.js');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode] = process.argv.slice(2);
  if (mode !== '--write' && mode !== '--check') throw new Error('Usage: sync-client.mjs --write | --check');
  syncClient({ write: mode === '--write' });
}
