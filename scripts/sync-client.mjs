import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('lib/client.js', root);
const fragments = [
  '01-i18n-theme', '02-status-settings', '03-sidechat', '04-modes-dot-nav',
  '05-dot-rail-hud', '06-entry',
];

export function syncClient({ write = false } = {}) {
  // A few fragments interleave to preserve the classic loader's declaration
  // order and the boundaries used by tests that evaluate sections in a VM.
  const sections = new Map();
  for (const fragment of fragments) {
    const source = readFileSync(new URL(`client/${fragment}.js`, root), 'utf8').replace(/\r\n/g, '\n');
    const end = '// @client-end\n';
    if (!source.endsWith(end)) throw new Error(`Missing end marker in ${fragment}`);
    const [prefix, ...parts] = source.slice(0, -end.length).split(/^\/\/ @client-section (\d+)\n/gm);
    if (prefix || !parts.length) throw new Error(`Missing section marker in ${fragment}`);
    for (let index = 0; index < parts.length; index += 2) {
      const order = Number(parts[index]);
      if (sections.has(order)) throw new Error(`Duplicate client section ${order}`);
      sections.set(order, parts[index + 1]);
    }
  }
  let body = '';
  for (let order = 1; order <= sections.size; order++) {
    if (!sections.has(order)) throw new Error(`Missing client section ${order}`);
    body += sections.get(order);
  }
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
