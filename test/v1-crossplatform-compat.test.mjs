import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectHostCapabilities, isIncompatibleDotArchiveError } from '../lib/host-compat.js';
import { readOnlyShell, searchPaths, verificationCommand } from '../lib/shell-checks.js';

test('shell-checks accepts safe Windows paths and .exe/.cmd wrappers while remaining fail-closed', () => {
  assert.deepEqual(searchPaths('rg.exe pattern src\\app.js'), ['src\\app.js']);
  assert.equal(readOnlyShell('rg.exe pattern C:\\repo\\src\\index.js'), true);
  assert.equal(readOnlyShell('git.exe status'), true);
  assert.equal(verificationCommand('node.exe --test test\\unit.test.mjs'), true);
  assert.equal(verificationCommand('npm.cmd test'), true);
  assert.equal(verificationCommand('pnpm.cmd run typecheck'), true);
  assert.equal(verificationCommand('py.exe -m pytest tests\\test_api.py'), true);

  // Fail-closed against trailing backslashes, UNC escapes, shell metacharacters, and path-qualified binaries
  assert.equal(readOnlyShell('rg pattern src\\'), false);
  assert.equal(readOnlyShell('rg pattern \\\\server\\share\\file.js'), false);
  assert.equal(readOnlyShell('rg pattern src\\;rm -rf /'), false);
  assert.equal(verificationCommand('./node.exe --test'), false);
  assert.equal(verificationCommand('C:\\bin\\node.exe --test'), false);
});

test('verificationCommand supports read-only linters/checkers and rejects mutating flags', () => {
  assert.equal(verificationCommand('ruff check src/'), true);
  assert.equal(verificationCommand('ruff check --fix src/'), false);
  assert.equal(verificationCommand('ruff check --fix-only src/'), false);
  assert.equal(verificationCommand('ruff check --unsafe-fixes src/'), false);
  assert.equal(verificationCommand('eslint src/'), true);
  assert.equal(verificationCommand('eslint --fix src/'), false);
  assert.equal(verificationCommand('eslint --fix-dry-run src/'), false);
  assert.equal(verificationCommand('npx.cmd --no-install eslint src/'), true);
  assert.equal(verificationCommand('npx --no-install eslint --fix src/'), false);
  assert.equal(verificationCommand('mypy src/'), true);
  assert.equal(verificationCommand('mypy --install-types src/'), false);
  assert.equal(verificationCommand('dotnet.exe test'), true);
  assert.equal(verificationCommand('dotnet test -o /tmp/out'), false);
});

test('host-compat capability inspection and archive error classification handle structured errors and causes', () => {
  const presentAsCtx = { get: (k) => (k === 'tools' ? { presentAs: () => {} } : k === 'sandboxPolicy' ? { resolve: () => ({}) } : undefined) };
  assert.deepEqual(inspectHostCapabilities(presentAsCtx), {
    nativePresentation: 'presentAs',
    legacySubagentBackgroundMode: false,
    hasSandboxPolicy: true,
    hasApprovalPolicy: false,
  });

  const executorCtx = { get: (k) => (k === 'tools' ? { setExecutor: () => {} } : k === 'approval' ? { effectivePolicy: () => 'never' } : undefined) };
  assert.equal(inspectHostCapabilities(executorCtx).nativePresentation, 'setExecutor');
  assert.equal(inspectHostCapabilities(executorCtx).hasApprovalPolicy, true);

  assert.equal(isIncompatibleDotArchiveError(new Error('turn/start does not open the expected turn')), true);
  assert.equal(isIncompatibleDotArchiveError({ code: 'INCOMPATIBLE_DOT_ARCHIVE' }), true);
  assert.equal(isIncompatibleDotArchiveError(new Error('failed to load', { cause: new Error('turn/start mismatch for expected turn 0') })), true);
  assert.equal(isIncompatibleDotArchiveError(new Error('unrelated network timeout')), false);
});
