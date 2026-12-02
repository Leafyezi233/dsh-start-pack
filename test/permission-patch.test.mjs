import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { parse } from 'yaml'

test('host patch keeps native permission identities and adds only the two sandboxed batch presets', async () => {
  const source = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  const patch = parse(source, { customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: String }] })
  assert.deepEqual([...patch[0].insert.map(row => row.id), patch[1].id], [
    'powerpack', 'powerpack-skills', 'permission',
  ])
  assert.equal(patch[0].insert[1].config.includeDefaultRoots, false)
  assert.equal(patch[1].name, '@deepseek-ai/dsh-permission-presets')
  assert.equal(patch[1].config.defaultPreset, undefined)
  const specs = patch[1].config.presets
  assert.deepEqual(Object.keys(specs), [
    'read-only', 'workspace-write', 'danger-full-access', 'readonly-batch', 'workspace-batch',
  ])
  assert.deepEqual(Object.fromEntries(Object.entries(specs).map(([key, spec]) => [
    key, [spec.sandbox, spec.approval],
  ])), {
    'read-only': ['read-only', 'ask'],
    'workspace-write': ['workspace-write', 'ask'],
    'danger-full-access': ['danger-full-access', 'never'],
    'readonly-batch': ['read-only', 'never'],
    'workspace-batch': ['workspace-write', 'never'],
  })
})
