// Conformance suite — every example in spec/spec.md becomes a test.
//
// The spec doubles as the suite: each `example` fence asserts that toHtml(input) equals the
// expected HTML pivot, so the spec and the implementation cannot drift.

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { extractExamples } from '../tools/extract-examples.js'
import { normalize } from '../tools/normalize.js'
import { toHtml } from '../src/index.js'

const spec = readFileSync(new URL('../spec/spec.md', import.meta.url), 'utf8')
const examples = extractExamples(spec)

test('spec contains conformance examples', () => {
  assert.ok(examples.length > 0, 'expected at least one example in spec/spec.md')
})

for (const [i, ex] of examples.entries()) {
  test(`example ${i + 1} — ${ex.section} (spec.md:${ex.line})`,
    () => { assert.equal(normalize(toHtml(ex.input)), normalize(ex.output)) })
}
