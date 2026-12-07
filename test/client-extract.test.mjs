import assert from 'node:assert/strict';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { extractDeclarations } from './client-extract.mjs';

test('client test extraction handles comments, regexes, templates, nested bindings and independent order', () => {
  const source = [
    'function unrelated() { throw new Error("unrelated"); }',
    'function selected({ count = 0 } = {}) {',
    '  const countBrace = /[{}]/.test("}");',
    '  return [count + config.increment, countBrace];',
    '}',
    'const config = {',
    '  increment: 2, note: `nested \${(() => { return "}" })()}`,',
    '};',
    'function later() {}',
  ].join('\n');
  const picked = extractDeclarations(source, ['config', 'selected']);
  assert.doesNotMatch(picked, /function unrelated|function later/);
  assert.equal(JSON.stringify(runInNewContext(picked + '\nselected()')), '[2,true]');
  assert.throws(() => extractDeclarations(source, ['missing']), /Expected one client declaration/);
});
