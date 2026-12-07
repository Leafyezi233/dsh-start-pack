import { Script } from 'node:vm';

// Client declarations start at column zero. Let V8 check candidate ends rather
// than count braces in regexes, templates, strings, destructuring and comments.
export function extractDeclarations(source, names) {
  return names.map(name => {
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw new Error('Expected a declaration name');
    const escaped = name.replaceAll('$', '\\$');
    const starts = [...source.matchAll(new RegExp(
      '^(?:(?<fn>(?:async )?function)\\s+' + escaped + '\\s*\\(|const\\s+' + escaped + '\\s*=)', 'gm',
    ))];
    if (starts.length !== 1) throw new Error('Expected one client declaration for ' + name);
    const [start] = starts, rest = source.slice(start.index);
    const ends = start.groups.fn ? /^}[ \t]*$/gm : /;[ \t]*$/gm;
    for (const end of rest.matchAll(ends)) {
      const candidate = rest.slice(0, end.index + end[0].length);
      try { new Script(candidate); } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        continue;
      }
      return candidate;
    }
    throw new Error('Unterminated client declaration: ' + name);
  }).join('\n');
}
