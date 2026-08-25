// Role validation + attribute behaviors — the guarantees that aren't expressible as a spec
// input→output example (errors, the no-class branch, attribute mapping).

import test from 'node:test'
import assert from 'node:assert/strict'
import { toHtml } from '../src/index.js'

test('unknown role for a declared class is an error (no silent fallback)', () => {
  assert.throws(
    () => toHtml('---\nclass: letter\n---\n\n:::bogus-role\nx\n:::'),
    /unknown role ":bogus-role"/
  )
})

test('validation errors carry the source line and column', () => {
  assert.throws(
    () => toHtml('---\nclass: letter\n---\n\nDear X,\n\n::bogus[y]\n'),
    /unknown role ":bogus".*\(line 7, column 1\)/
  )
})

test('known role for the declared class renders', () => {
  assert.equal(
    toHtml('---\nclass: letter\n---\n\n::date[March 3, 2026]'),
    '<div data-role="date" dir="auto">March 3, 2026</div>'
  )
})

test('without a declared class, roles pass through unvalidated', () => {
  assert.equal(
    toHtml('::anything[x]'),
    '<div data-role="anything" dir="auto">x</div>'
  )
})

test('id and class attributes attach to the role as a separate axis', () => {
  assert.equal(
    toHtml('---\nclass: letter\n---\n\n:::signature-block{#signer .compact}\nDana Cole\n:::'),
    '<div data-role="signature-block" id="signer" class="compact" dir="auto">Dana Cole</div>'
  )
})

test('a dir attribute overrides the auto default', () => {
  assert.equal(
    toHtml('::anything[x]{dir=rtl}'),
    '<div data-role="anything" dir="rtl">x</div>'
  )
})

test('an invalid dir value is an error (no silent fallback)', () => {
  assert.throws(
    () => toHtml('::anything[x]{dir=sideways}'),
    /invalid dir "sideways"/
  )
})
