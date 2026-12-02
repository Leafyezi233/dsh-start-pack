import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { countTokens } from '@cyberlangke/tokkit-deepseek';
import { parse } from 'yaml';

const skillRoot = new URL('../skills/', import.meta.url);
const tokenizer = 'deepseek-v3.2';
const tokenOptions = { addSpecialTokens: false };
const skillNames = [
  'context-cache-hygiene',
  'dsh-bundle-packaging',
  'evidence-code-review',
  'git-gh-workflow',
  'parallel-delegation-playbook',
  'playwright-web-verify',
  'project-memory-handoff',
  'repo-architecture-scout',
  'safe-refactor-migration',
  'sandbox-permission-guide',
  'systematic-debugging',
  'tdd-regression-loop',
];

test('all twelve bundled skills have valid frontmatter and fit the content budgets', async (t) => {
  const entries = await readdir(skillRoot, { withFileTypes: true });
  assert.ok(entries.every((entry) => entry.isDirectory()), 'skills contains only skill directories');
  assert.deepEqual(entries.map((entry) => entry.name).sort(), skillNames);

  const catalogLines = [];
  for (const name of skillNames) {
    await t.test(name, async () => {
      const document = await readFile(new URL(`${name}/SKILL.md`, skillRoot), 'utf8');
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(document);
      assert.ok(frontmatter, 'SKILL.md must begin with YAML frontmatter');

      const metadata = parse(frontmatter[1]);
      assert.equal(metadata.name, name);
      assert.match(metadata.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.equal(typeof metadata.description, 'string');
      assert.ok(metadata.description.trim(), 'description is required');
      assert.equal(typeof metadata.whenToUse, 'string');
      assert.equal(metadata.when_to_use, metadata.whenToUse);
      assert.match(metadata.whenToUse, /\p{Script=Han}/u);
      assert.match(metadata.whenToUse, /[a-zA-Z]{2}/);

      // UTF-8 bytes give a conservative ceiling for byte-based tokenizers.
      const descriptionBytes = Buffer.byteLength(metadata.description);
      assert.ok(descriptionBytes <= 40, `description uses ${descriptionBytes} UTF-8 bytes`);
      const escapedDescription = metadata.description
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
      catalogLines.push(`- \`${name}\`: ${escapedDescription}`);

      const body = document.slice(frontmatter[0].length).replaceAll('\r\n', '\n').trim();
      const bodyTokens = await countTokens(body, tokenizer, tokenOptions);
      assert.ok(bodyTokens >= 1500 && bodyTokens <= 3500, `body uses ${bodyTokens} ${tokenizer} tokens`);
    });
  }
  const catalogTokens = await countTokens(catalogLines.join('\n'), tokenizer, tokenOptions);
  assert.ok(catalogTokens <= 480, `catalog uses ${catalogTokens} ${tokenizer} tokens`);
});
