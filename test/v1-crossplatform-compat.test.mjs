import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sensitiveShellCommand } from '../lib/guardrails.js';
import { inspectHostCapabilities, isIncompatibleDotArchiveError } from '../lib/host-compat.js';
import { readOnlyShell, searchPaths, verificationCommand } from '../lib/shell-checks.js';

test('shell-checks keeps POSIX fail-closed against backslash escapes while supporting safe Windows paths', () => {
  // POSIX: unquoted backslashes must fail closed so .e\nv / --out\put / --f\ix cannot bypass checks
  assert.equal(searchPaths('rg secret .e\\nv', { platform: 'linux' }), undefined);
  assert.equal(readOnlyShell('git diff --out\\put=pwn.patch', { platform: 'linux' }), false);
  assert.equal(verificationCommand('ruff check --f\\ix src/', { platform: 'linux' }), false);
  assert.equal(verificationCommand('eslint --f\\ix src/', { platform: 'linux' }), false);
  assert.equal(sensitiveShellCommand('rg secret .e\\nv'), false); // fail-closed in readOnlyShell

  // Windows: safe paths, quoted paths with spaces, and .exe/.cmd wrappers
  const win = { platform: 'win32' };
  assert.deepEqual(searchPaths('rg.exe pattern src\\app.js', win), ['src\\app.js']);
  assert.equal(readOnlyShell('rg.exe pattern C:\\repo\\src\\index.js', win), true);
  assert.equal(readOnlyShell('rg.exe pat "C:\\My Docs\\app.js"', win), true);
  assert.equal(readOnlyShell('git.exe status', win), true);
  assert.equal(verificationCommand('node.exe --test test\\unit.test.mjs', win), true);
  assert.equal(verificationCommand('npm.cmd test', win), true);
  assert.equal(verificationCommand('pnpm.cmd run typecheck', win), true);
  assert.equal(verificationCommand('py.exe -m pytest tests\\test_api.py', win), true);
  assert.equal(verificationCommand('py -3.12 -m unittest', win), true);

  // Fail-closed against flags with backslashes, trailing backslashes, UNC escapes, and path-qualified binaries
  assert.equal(readOnlyShell('rg pattern src\\', win), false);
  assert.equal(readOnlyShell('rg pattern \\\\server\\share\\file.js', win), false);
  assert.equal(readOnlyShell('rg pattern src\\;rm -rf /', win), false);
  assert.equal(verificationCommand('ruff check --f\\ix src/', win), false);
  assert.equal(verificationCommand('./node.exe --test', win), false);
  assert.equal(verificationCommand('C:\\bin\\node.exe --test', win), false);
});

test('verificationCommand supports read-only linters/checkers and rejects all mutating or report-writing flags', () => {
  assert.equal(verificationCommand('ruff check src/'), true);
  assert.equal(verificationCommand('ruff check --fix src/'), false);
  assert.equal(verificationCommand('ruff check --fix-only src/'), false);
  assert.equal(verificationCommand('ruff check --unsafe-fixes src/'), false);
  assert.equal(verificationCommand('ruff check --output-file=out.txt src/'), false);
  assert.equal(verificationCommand('ruff check -oout.txt src/'), false);

  assert.equal(verificationCommand('eslint src/'), true);
  assert.equal(verificationCommand('eslint --fix src/'), false);
  assert.equal(verificationCommand('eslint --fix-dry-run src/'), false);
  assert.equal(verificationCommand('eslint --fix-type=problem src/'), false);
  assert.equal(verificationCommand('eslint --output-file=out.txt src/'), false);
  assert.equal(verificationCommand('eslint --cache src/'), false);
  assert.equal(verificationCommand('npx.cmd --no-install eslint src/'), true);
  assert.equal(verificationCommand('npx --no-install eslint --fix src/'), false);

  assert.equal(verificationCommand('mypy src/'), true);
  assert.equal(verificationCommand('mypy --install-types src/'), false);
  assert.equal(verificationCommand('mypy --html-report /tmp/rep src/'), false);
  assert.equal(verificationCommand('mypy --junit-xml=report.xml src/'), false);

  assert.equal(verificationCommand('dotnet.exe test --no-build'), true);
  assert.equal(verificationCommand('dotnet test'), false);
  assert.equal(verificationCommand('dotnet test --no-build --output=/tmp/out'), false);
  assert.equal(verificationCommand('dotnet test --no-build -o/tmp/out'), false);
  assert.equal(verificationCommand('dotnet test --no-build --logger=trx'), false);
});

test('host-compat capability inspection requires full method pairs and archive error handles strings and multiline', () => {
  const incompletePresentAs = { get: (k) => (k === 'tools' ? { presentAs: () => {} } : undefined) };
  assert.equal(inspectHostCapabilities(incompletePresentAs).nativePresentation, 'unavailable');

  const fullPresentAs = { get: (k) => (k === 'tools' ? { presentAs: () => {}, modeFor: () => 'ptc' } : k === 'sandboxPolicy' ? { resolve: () => ({}) } : undefined) };
  assert.deepEqual(inspectHostCapabilities(fullPresentAs), {
    nativePresentation: 'presentAs',
    legacySubagentBackgroundMode: false,
    hasSandboxPolicy: true,
    hasApprovalPolicy: false,
  });

  const incompleteSetRoot = { get: (k) => (k === 'tools' ? { getAll: () => [] } : undefined) };
  assert.equal(inspectHostCapabilities(incompleteSetRoot).nativePresentation, 'unavailable');

  const fullSetRoot = { get: (k) => (k === 'tools' ? { getAll: () => [], setRoot: () => {} } : undefined) };
  assert.equal(inspectHostCapabilities(null, { ctx: fullSetRoot }).nativePresentation, 'setRoot');

  assert.equal(isIncompatibleDotArchiveError('turn/start does not open the expected turn'), true);
  assert.equal(isIncompatibleDotArchiveError(new Error('turn/start failed:\nexpected turn 0')), true);
  assert.equal(isIncompatibleDotArchiveError({ code: 'INCOMPATIBLE_DOT_ARCHIVE' }), true);
  assert.equal(isIncompatibleDotArchiveError(new Error('failed', { cause: 'turn/start does not open the expected turn' })), true);
  assert.equal(isIncompatibleDotArchiveError(new Error('unrelated network timeout')), false);
});
