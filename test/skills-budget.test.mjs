import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { countTokens } from '@cyberlangke/tokkit-deepseek';
import { parse } from 'yaml';

const skillRoot = new URL('../skills/', import.meta.url);
const tokenizer = 'deepseek-v3.2';
const tokenOptions = { addSpecialTokens: false };
const skillNames = ['context-cache-hygiene','dsh-bundle-packaging','dsh-forma-modeling','dsh-impeccable','project-memory-handoff','ptc-run-code-patterns','sandbox-permission-guide','self-audit-gate','swarm-orchestration'];

test('all specialized bundled skills have valid frontmatter and fit the content budgets', async (t) => {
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
      if (name === 'dsh-impeccable') {
        // The entry point routes to one bundled playbook; neither is loaded eagerly.
        assert.ok(bodyTokens <= 500, `design skill entry uses ${bodyTokens} tokens`);
        for (const mode of ['critique', 'polish']) {
          const playbook = await readFile(new URL(`${name}/references/${mode}.md`, skillRoot), 'utf8');
          const total = bodyTokens + await countTokens(playbook, tokenizer, tokenOptions);
          assert.ok(total >= 400 && total <= 1200, `${mode} workflow uses ${total} tokens`);
        }
      } else {
        assert.ok(bodyTokens >= 400 && bodyTokens <= 2500, `body uses ${bodyTokens} ${tokenizer} tokens`);
      }
    });
  }
  const catalogTokens = await countTokens(catalogLines.join('\n'), tokenizer, tokenOptions);
  assert.ok(catalogTokens <= 480, `catalog uses ${catalogTokens} ${tokenizer} tokens`);
});

test('optional opt-in skills have valid frontmatter and stay outside the npm bundle', async (t) => {
  const optionalRoot = new URL('../optional-skills/', import.meta.url);
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(!pkg.files.some((entry) => /^(?:\.\/)?optional-skills(?:\/|$)/.test(entry)), 'optional-skills must stay outside npm package files');

  const entries = await readdir(optionalRoot, { withFileTypes: true });
  assert.ok(entries.length > 0, 'optional-skills should contain at least one skill directory');
  assert.ok(entries.every((entry) => entry.isDirectory()), 'optional-skills contains only skill directories');

  for (const entry of entries) {
    await t.test(entry.name, async () => {
      const document = await readFile(new URL(`${entry.name}/SKILL.md`, optionalRoot), 'utf8');
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(document);
      assert.ok(frontmatter, 'optional SKILL.md must begin with YAML frontmatter');

      const metadata = parse(frontmatter[1]);
      assert.equal(metadata.name, entry.name);
      assert.match(metadata.name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.equal(typeof metadata.description, 'string');
      assert.ok(metadata.description.trim(), 'description is required');
      assert.ok(Buffer.byteLength(metadata.description) <= 64, 'optional skill description stays concise');
      assert.equal(typeof metadata.whenToUse, 'string');
      assert.equal(metadata.when_to_use, metadata.whenToUse);
      assert.match(metadata.whenToUse, /\p{Script=Han}/u);
      assert.match(metadata.whenToUse, /[a-zA-Z]{2}/);
      const body = document.slice(frontmatter[0].length).replaceAll('\r\n', '\n').trim();
      const bodyTokens = await countTokens(body, tokenizer, tokenOptions);
      assert.ok(bodyTokens >= 100 && bodyTokens <= 2500, `optional body uses ${bodyTokens} ${tokenizer} tokens`);
      for (const match of body.matchAll(/\]\(([^)#:]+)\)/g)) {
        const ref = match[1];
        if (!/^https?:\/\//i.test(ref)) await readFile(new URL(`${entry.name}/${ref}`, optionalRoot), 'utf8');
      }
    });
  }
});
