import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';
import { redactText } from '../lib/cross-session.js';
import { REDACTION_INPUT_LIMIT, REDACTION_OVERSIZE } from '../lib/text-redaction.js';
import { createDotConcierge } from '../lib/dot-concierge.js';

test('shared sanitizer masks env/JSON assignments, prefixed tokens and non-HTTP URL credentials', () => {
  const examples = [
    ['OPENAI_API_KEY=example-value', 'example-value'],
    ['service-access-token=example-value', 'example-value'],
    ['apiKey=example-value', 'example-value'],
    ['clientSecret=example-value', 'example-value'],
    ['accessToken=example-value', 'example-value'],
    ['{"password": "example value"}', 'example value'],
    ['authorization: Bearer example-value', 'example-value'],
    ['postgres://user:example-pass@db.local/app', 'example-pass'],
    ['redis://:example-pass@localhost/0', 'example-pass'],
    ['sk-example123456789', 'sk-example123456789'],
    ['Note.sk-example123456789.', 'sk-example123456789'],
    ['eyJexample.headerpart.signaturepart', 'eyJexample.headerpart.signaturepart'],
    ['github_pat_example123456789', 'github_pat_example123456789'],
  ];
  for (const [input, secret] of examples) {
    const result = redactText(input, Infinity);
    assert.ok(!result.includes(secret));
    assert.match(result, /\[REDACTED\]/);
    assert.equal(redactText(result, Infinity), result, 'sanitizing twice is stable');
  }
  assert.equal(redactText('你好，普通笔记 😊', Infinity), '你好，普通笔记 😊');
  const ordinary = 'monkey: capuchin\nhockey: practice\nturnkey: solution\nTurkey: country';
  assert.equal(redactText(ordinary, Infinity), ordinary);
});

test('quoted multiline values and unfinished private-key blocks are removed before truncation', () => {
  const quoted = 'password="line one\nline two"\nKeep this note.';
  assert.equal(redactText(quoted, Infinity), 'password="[REDACTED]"\nKeep this note.');
  assert.equal(redactText('password="unfinished\nsecond line', Infinity), 'password=[REDACTED]');
  const pem = 'Before\n-----BEGIN PRIVATE KEY-----\nexample-only\n-----END PRIVATE KEY-----\nAfter';
  assert.equal(redactText(pem, Infinity), 'Before\n[REDACTED]\nAfter');
  assert.equal(redactText('-----BEGIN RSA PRIVATE KEY-----\nexample-only', Infinity), '[REDACTED]');
  assert.equal(redactText(quoted, 12), 'password="[R');
});

test('empty bare assignments do not consume the next line of ordinary notes', () => {
  for (const newline of ['\n', '\r\n']) {
    for (const heading of ['Key:', 'password= \t', 'Token:\t']) {
      const note = heading + newline + 'Deploy on Friday';
      assert.equal(redactText(note, Infinity), note);
    }
    const quotedNote = 'Key:' + newline + '"Deploy on Friday"';
    assert.equal(redactText(quotedNote, Infinity), quotedNote);
    const authNote = 'Authorization: Bearer \t' + newline + 'Deploy on Friday';
    assert.equal(redactText(authNote, Infinity), 'Authorization: [REDACTED]' + newline + 'Deploy on Friday');
    const json = '{"password":' + newline + '  "synthetic value"}';
    assert.equal(redactText(json, Infinity), '{"password":' + newline + '  "[REDACTED]"}');
  }
});

test('known credential prefixes after a hyphen retain the label but not the credential', () => {
  for (const token of ['sk-synthetic123456789', 'ghp_synthetic123456789', 'AKIA0123456789ABCDEF']) {
    const value = 'Fixture-label-' + token + '.';
    // Check the masked prefix before truncation can retain any token bytes.
    assert.equal(redactText(value, 19), 'Fixture-label-[REDA');
    assert.equal(redactText(value, Infinity), 'Fixture-label-[REDACTED].');
  }
  const ordinary = 'fixture-sk-short';
  assert.equal(redactText(ordinary, Infinity), ordinary);
});

test('URL userinfo may contain a semicolon without consuming adjacent prose', () => {
  const url = 'https://fixture:synthetic;example@example.test/path';
  const scrubbed = 'https://[REDACTED]@example.test/path';
  const note = 'Open (' + url + '); then review.';
  const result = 'Open (' + scrubbed + '); then review.';
  assert.equal(redactText(note, Infinity), result);
  assert.equal(redactText(result, Infinity), result);
  const clean = 'https://docs.example.test:8443';
  assert.equal(redactText(clean + '; then review.', Infinity), clean + '; then review.');
  assert.equal(redactText(clean + ';' + url, Infinity), clean + ';' + scrubbed);
});

test('ordinary long prose has a hard input budget, bounded passes and no object coercion', () => {
  const prose = 'Ordinary project notes, 中文与 emoji 😊.\n'.repeat(2000).slice(0, REDACTION_INPUT_LIMIT);
  const start = performance.now();
  assert.equal(redactText(prose, Infinity), prose);
  assert.ok(performance.now() - start < 2000, 'bounded ordinary text should finish promptly');
  assert.equal(redactText(prose + 'x', Infinity), REDACTION_OVERSIZE);
  assert.throws(() => redactText(prose + 'x', Infinity, { rejectOversize: true }), /safety limit/);
  assert.match(redactText({ toString() { assert.fail('must not run'); } }), /unsupported/);
  assert.throws(() => redactText('hello', -1), /output limit/);
});

test('memory uses the preview sanitizer and preserves previous bytes on oversized input', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pp-safe-memory-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const dot = createDotConcierge({ directory: dir });
  const text = 'Keep this.\nOPENAI_API_KEY=example-value\npassword="first\nsecond"';
  const expected = redactText(text, Infinity);
  assert.equal(await dot.updateMemory(text), expected);
  assert.equal(await dot.memory(), expected);
  await assert.rejects(dot.updateMemory('n'.repeat(REDACTION_INPUT_LIMIT + 1)), /existing memory was not changed/);
  assert.equal(await readFile(join(dir, 'memory.md'), 'utf8'), expected);
  const unicode = await dot.updateMemory('界😊'.repeat(6000));
  assert.ok(Buffer.byteLength(unicode) <= 16 * 1024);
  assert.ok(!unicode.includes('\uFFFD'));
});
