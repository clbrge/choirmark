const BLOCK = 'div|p|ul|ol|li|section|article|figure|figcaption|table|thead|tbody|tr|td|th|caption|blockquote|h[1-6]|pre|hr'

export function normalize (html) {
  html = html.replace(/<([a-z][\w-]*)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>/g, (_, tag, attrs) => {
    const pairs = [...attrs.matchAll(/([\w-]+)(="[^"]*")?/g)].map(a => a[1] + (a[2] || '')).sort()
    return '<' + tag + (pairs.length ? ' ' + pairs.join(' ') : '') + '>'
  })
  const after = new RegExp(`(</?(?:${BLOCK})\\b[^>]*>)\\s+`, 'g')
  const before = new RegExp(`\\s+(</?(?:${BLOCK})\\b)`, 'g')
  let prev
  do { prev = html; html = html.replace(after, '$1').replace(before, '$1') } while (html !== prev)
  return html.split(TAG).map((part, i) => i % 2 ? part.replace(/"[^"]*"/g, v => `"${escape(v.slice(1, -1)).replace(/"/g, '&quot;')}"`) : escape(part)).join('').trim()
}

const TAG = /(<\/?[a-z](?:"[^"]*"|[^">])*>)/
const NAMED = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }

const escape = text => text
  .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(lt|gt|amp|quot|apos));/gi, (_, hex, dec, name) =>
    name ? NAMED[name.toLowerCase()] : String.fromCodePoint(hex ? parseInt(hex, 16) : Number(dec)))
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
