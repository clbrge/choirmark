import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frontMatter } from '../src/index.js'

test('frontMatter — parses keys and strips YAML line comments', () => {
  assert.deepEqual(frontMatter('---\nclass: letter # the jurisdiction\ntype: invoice\n---\nbody'), { class: 'letter', type: 'invoice' })
})

test('frontMatter — quoted and typed scalars follow YAML, not raw text', () => {
  assert.deepEqual(frontMatter('---\ntitle: "Q3: results"\nrate: 0.2\n---'), { title: 'Q3: results', rate: 0.2 })
})

test('frontMatter — no front matter yields an empty object', () => {
  assert.deepEqual(frontMatter('# just a heading\n'), {})
})

test('frontMatter — reads CRLF line endings', () => {
  assert.deepEqual(frontMatter('---\r\nclass: letter\r\ntitle: x\r\n---\r\n\r\nbody'), { class: 'letter', title: 'x' })
})
