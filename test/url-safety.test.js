import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toHtml } from '../src/index.js'

const imgSrc = url => {
  const m = toHtml(`![x](${url})`).match(/<img[^>]*>/)
  return m && /\ssrc="/.test(m[0])
}

test('url safety — safe schemes and image data: survive on src', () => {
  for (const u of [
    'https://example.com/a.png', 'http://example.com/a.png', 'img:logo', '/relative/path.png',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', 'data:image/png;base64,iVBORw0KGgo=',
    'data:image/jpeg;base64,/9j/', 'data:image/gif;base64,R0lGOD', 'data:image/webp;base64,UklG'
  ]) assert.equal(imgSrc(u), true, u)
})

test('url safety — script and non-image data: are dropped from src', () => {
  for (const u of [
    'javascript:alert(1)', 'data:text/html,<script>x</script>', 'data:application/json,{}',
    'data:text/javascript,alert(1)', 'vbscript:msgbox(1)'
  ]) assert.equal(imgSrc(u), false, u)
})
