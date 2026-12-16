// Role validation + attribute behaviors — the guarantees that aren't expressible as a spec
// input→output example (errors, the no-class branch, attribute mapping).

import test from 'node:test'
import assert from 'node:assert/strict'
import { parse, toHtml } from '../src/index.js'

test('unknown role for a declared class is an error (no silent fallback)', () => {
  assert.throws(
    () => toHtml('---\nclass: letter\n---\n\n:::bogus-role\nx\n:::'),
    /unknown role "bogus-role"/
  )
})

test('validation errors carry the source line and column', () => {
  assert.throws(
    () => toHtml('---\nclass: letter\n---\n\nDear X,\n\n::bogus[y]\n'),
    /unknown role "bogus".*\(line 7, column 1\)/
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

test('a table float with no table in it is an error carrying its line', () => {
  assert.throws(
    () => toHtml('---\nclass: folio\n---\n\n:::table{#tbl:x}\nno table\n:::'),
    /:::table needs a table inside it \(line 5, column 1\)/
  )
})

test('line items with no table in them are an error carrying their line', () => {
  assert.throws(
    () => toHtml('---\nclass: ledger\n---\n\n:::line-items\nUX audit, $1,800\n:::'),
    /:::line-items needs a table inside it \(line 5, column 1\)/
  )
})

const captionOf = body => toHtml(`:::figure{#fig:a}\n${body}\n:::`).match(/<figcaption>(.*)<\/figcaption>/s)?.[1]

test('text in the same paragraph as a figure image is its caption, on either side', () => {
  assert.equal(captionOf('![a](img:x)\nUnder *it*.'), 'Under <em>it</em>.')
  assert.equal(captionOf('![a](img:x) Beside it.'), 'Beside it.')
  assert.equal(captionOf('![a](img:x)  \nAfter a hard break.'), 'After a hard break.')
  assert.equal(captionOf('Above it.\n![a](img:x)'), 'Above it.')
  assert.equal(captionOf('![a](img:x)'), undefined)
})

test('caption paragraphs are kept apart by a space', () => {
  assert.equal(captionOf('![a](img:x)\nOne.\n\nTwo.'), 'One. Two.')
})

test('an unknown class is an error, never a document left unchecked', () => {
  for (const klass of ['lettre', 'constructor']) {
    assert.throws(
      () => toHtml(`---\nclass: ${klass}\n---\n\n::date[x]`),
      new RegExp(`unknown class "${klass}" — one of letter, folio, deck, ledger, brief, composed \\(line 1, column 1\\)`)
    )
  }
})

const vocabularies = { recipe: ['ingredients', 'yield'] }

test('a class supplied by the caller is checked against its own roles', () => {
  const source = role => `---\nclass: recipe\n---\n\n::${role}[x]`
  assert.equal(toHtml(source('yield'), { vocabularies }), '<div data-role="yield" dir="auto">x</div>')
  assert.equal(parse(source('yield'), { vocabularies }).children[1].name, 'yield')
  assert.throws(() => parse(source('yeild'), { vocabularies }), /unknown role "yeild" — not in the "recipe" class vocabulary \(line 5, column 1\)/)
  assert.throws(() => toHtml(source('yield')), /unknown class "recipe"/)
})

test('a supplied class can be a segment, and leaves the five as they are', () => {
  assert.equal(
    toHtml('::::segment{.recipe}\n::yield[x]\n::::', { vocabularies }),
    '<section data-class="recipe"><div data-role="yield" dir="auto">x</div></section>'
  )
  assert.throws(() => toHtml('---\nclass: letter\n---\n\n::yield[x]', { vocabularies }), /unknown role "yield"/)
})

test('a class of the specification cannot be redefined', () => {
  for (const name of ['letter', 'composed']) {
    assert.throws(() => toHtml('x', { vocabularies: { [name]: ['x'] } }), new RegExp(`class "${name}" is defined by the specification`))
  }
})

const composed = body => toHtml(`---\nclass: composed\n---\n\n${body}`)

test('a composed document holds segments and nothing else', () => {
  assert.match(composed('::::segment{.letter}\nSee [x].\n::::\n\n[x]: https://example.com'), /^<section data-class="letter">/)
  assert.throws(() => composed('::::segment{.letter}\nDear X,\n::::\n\nStray.'), /holds only segments — this content is outside one \(line 9, column 1\)/)
  assert.throws(() => composed('::date[x]'), /holds only segments/)
  assert.throws(() => composed(''), /needs at least one :::segment \(line 1, column 1\)/)
})

test('composed is not a class a segment can name', () => {
  assert.throws(() => composed('::::segment{.composed}\nx\n::::'), /one of letter, folio, deck, ledger, brief \(/)
})

const sections = html => html.split(/(?=<section data-class)/)

test('each segment lists its own footnotes, numbered from 1', () => {
  const html = composed('::::segment{.letter}\nA[^1]\n\n[^1]: Letter note.\n::::\n\n::::segment{.folio}\nB[^1] C[^x]\n\n[^1]: Folio note.\n::::\n\n::::segment{.brief}\nD\n::::\n\n[x]: https://example.com\n\n[^x]: Outside, [x].')
  const [letter, folio, brief] = sections(html)
  assert.match(letter, /Letter note\..*<\/section><\/section>\s*$/s)
  assert.doesNotMatch(letter, /Folio note|Outside/)
  assert.match(folio, />1<\/a><\/sup> C<sup>.*>2<\/a><\/sup>.*Folio note\..*Outside, <a href="https:\/\/example\.com">x<\/a>/s)
  assert.doesNotMatch(folio, /Letter note/)
  assert.doesNotMatch(brief, /footnote/)
})

test('footnote ids are unique across segments and every reference resolves', () => {
  const html = composed('::::segment{.letter}\nA[^1] again[^1]\n\n[^1]: One.\n::::\n\n::::segment{.folio}\nB[^1]\n\n[^1]: Two.\n::::')
  const ids = [...html.matchAll(/ id="([^"]*)"/g)].map(m => m[1])
  assert.equal(new Set(ids).size, ids.length)
  for (const [, id] of html.matchAll(/(?:href="#|aria-describedby=")([^"]*)"/g)) assert.ok(ids.includes(id), id)
})
