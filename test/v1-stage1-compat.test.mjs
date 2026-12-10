import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { extractDeclarations } from './client-extract.mjs';
import { createNativeSelector, isIncompatibleDotArchiveError } from '../lib/host-compat.js';
import { readOnlyShell, searchPaths, verificationCommand } from '../lib/shell-checks.js';

test('Windows compatibility recognizes only simple existing checks and literal paths', () => {
  const win = { platform: 'win32' }, posix = { platform: 'linux' };
  assert.deepEqual(searchPaths('rg.exe pattern src\\app.js', win), ['src\\app.js']);
  assert.deepEqual(searchPaths('rg.exe pattern "C:\\My Docs\\app.js"', win), ['C:\\My Docs\\app.js']);
  for (const cmd of ['git.exe status', 'GIT.EXE diff', 'rg.exe pattern C:\\repo\\file.js'])
    assert.equal(readOnlyShell(cmd, win), true, cmd);
  for (const cmd of ['node.exe --test test\\unit.mjs', 'npm.cmd test', 'pnpm.cmd run typecheck', 'py.exe -3.12 -m unittest'])
    assert.equal(verificationCommand(cmd, win), true, cmd);
  for (const cmd of ['node.exe --test', 'npm.cmd test', 'NODE --test', 'py -m pytest'])
    assert.equal(verificationCommand(cmd, posix), false, cmd);
  assert.equal(searchPaths('rg pattern src\\file.js', posix), undefined);
  // These are classified only, never executed. Uncertain shell syntax stays closed.
  for (const cmd of ['rg pattern src\\', 'rg pattern "C:\\repo\\"', 'rg pattern \\\\server\\share',
    'rg pattern %HOME%', 'rg pattern !HOME!', 'rg pattern \'two words\'', 'rg pattern "a&b"',
    'git diff --output=report.patch', './git.exe status', 'C:\\bin\\git.exe status'])
    assert.equal(readOnlyShell(cmd, win), false, cmd);
  for (const cmd of ['node.exe --test %TEST_FILE%', './node.exe --test', 'C:\\bin\\node.exe --test',
    'ruff check src', 'eslint src', 'mypy src', 'dotnet test --no-build'])
    assert.equal(verificationCommand(cmd, win), false, cmd);
  assert.equal(verificationCommand('node --test', posix), true);
});

test('native selector requires complete capability pairs without weakening fallback', async () => {
  const select = createNativeSelector(() => assert.fail('unexpected host import'));
  await assert.rejects(select({ ctx: { get: () => ({ presentAs() {} }) } }), /unavailable/);
  await assert.rejects(select({ ctx: { get: () => ({ getAll: () => [{ name: 'run_code' }] }) } }), /unavailable/);
  let selected = 0;
  const agent = { ctx: { get: () => ({ modeFor: () => 'ptc', presentAs: () => selected++ }) } };
  await select(agent); await select(agent);
  assert.equal(selected, 1);
});

test('archive compatibility recognizes bounded nested known errors, not unrelated turn failures', () => {
  const known = 'turn/start does not open the expected turn';
  for (const error of [known, new Error(known), new Error('wrapped', { cause: new Error(known) }),
    { code: 'INCOMPATIBLE_DOT_ARCHIVE' }, new Error('turn/start does not open\n the expected turn')])
    assert.equal(isIncompatibleDotArchiveError(error), true);
  const cycle = new Error('unrelated'); cycle.cause = cycle;
  for (const error of [cycle, new Error('turn/start failed: expected turn 0'), null, new Error('network timeout')])
    assert.equal(isIncompatibleDotArchiveError(error), false);
});

test('active DOM selectors share one registry and escape CSS strings with or without CSS.escape', async () => {
  const source = await readFile(new URL('../lib/client.js', import.meta.url), 'utf8');
  const declarations = extractDeclarations(source, ['escapeAttrValue', 'HOST_DOM']);
  const host = runInNewContext(declarations + '\nHOST_DOM');
  assert.equal(Object.isFrozen(host), true);
  assert.equal(host.sessionContent('s-1'), '[data-conversation-content][data-conversation-session="s-1"]');
  assert.equal(host.sessionContainer('a"b\\c\nd'), '[data-conversation-session="a\\22 b\\5c c\\a d"]');
  const native = runInNewContext(declarations + '\nHOST_DOM', { CSS: { escape: value => 'escaped-' + value } });
  assert.equal(native.sessionContainer('s-1'), '[data-conversation-session="escaped-s-1"]');
  assert.doesNotMatch(source, /function probeHostSurface/);
});
