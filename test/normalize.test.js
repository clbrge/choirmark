import test from 'node:test'
import assert from 'node:assert/strict'
import { normalize } from '../tools/normalize.js'

const same = (a, b) => assert.equal(normalize(a), normalize(b))
const differ = (a, b) => assert.notEqual(normalize(a), normalize(b))

test('the spelling of a character reference is insignificant, in text and in attributes', () => {
  same('<p>A &#x3C;b> &amp; "c"</p>', '<p>A &lt;b&gt; &#38; &quot;c&quot;</p>')
  same('<a title="a &quot;b&quot; > c">x</a>', '<a title="a &#34;b&#x22; &gt; c">x</a>')
})

test('escaped text never equals markup, nor a reference its own escaped source', () => {
  differ('<p>&lt;b>x&lt;/b></p>', '<p><b>x</b></p>')
  differ('<p>&amp;lt;</p>', '<p>&lt;</p>')
})
