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
  return html.trim()
}
