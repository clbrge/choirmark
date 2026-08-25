// Golden fixtures — whole resolved `.cmk` documents snapshotted against their HTML pivot.
//
// The spec examples (spec.test.js) pin each construct atomically; these pin that the constructs
// compose into a real document. Each `fixtures/<class>/<name>.cmk` has a sibling `<name>.html`
// golden. Regenerate goldens after an intended change with `UPDATE=1 node --test`; the diff is
// then reviewed by hand before commit (the golden is human-approved, not whatever the parser emits).

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { normalize } from '../tools/normalize.js'
import { toHtml } from '../src/index.js'

const dir = new URL('../fixtures/', import.meta.url)
const update = process.env.UPDATE === '1'

const cmkFiles = readdirSync(dir, { recursive: true })
  .filter(f => f.endsWith('.cmk'))

for (const rel of cmkFiles) {
  test(`fixture — ${rel}`, () => {
    const cmk = readFileSync(new URL(rel, dir), 'utf8')
    const htmlUrl = new URL(rel.replace(/\.cmk$/, '.html'), dir)
    const actual = toHtml(cmk)
    if (update) { writeFileSync(htmlUrl, actual + '\n'); return }
    const expected = readFileSync(fileURLToPath(htmlUrl), 'utf8')
    assert.equal(normalize(actual), normalize(expected))
  })
}
