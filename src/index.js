// ChoirMark — reference implementation (public API).
//
// ChoirMark is an open format for documents: content carries the meaning, themes carry the
// look. See spec/spec.md for the format. The normative surface is the HTML pivot produced by
// toHtml(); test/spec.test.js runs every spec example through it.

import remarkRehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'
import { visit } from 'unist-util-visit'
import { processor, parse } from './parse.js'
import { stripLoneParagraph } from './roles.js'
import { directiveHandlers } from './structure.js'

export { parse }

// The closed per-class role vocabularies — the frozen interface, exported so a consuming engine
// (Aldina) validates against the same source of truth instead of redefining it.
export { vocabularies } from './roles.js'
export { elementRoles, structuralDirectives, frontMatter } from './structure.js'

// The serialized HTML pivot contract. Bump only when toHtml's output shape changes in a way a
// consumer must react to (role attributes, element mapping, anchor shape); a consumer pins the
// version it understands and refuses anything else rather than mis-rendering a newer pivot.
export const PIVOT_CONTRACT_VERSION = 1

// toHtml(source) → the role-tagged HTML pivot. Role directives render via directiveHandlers; raw HTML
// in the source is rendered as literal text (the `html` handler turns it into a text node, which
// rehype escapes) rather than passed through or silently dropped — there is no escape hatch, and the
// failure is visible, so content cannot bypass the role system.
const handlers = {
  html: (state, node) => ({ type: 'text', value: node.value }),
  ...directiveHandlers
}

const SAFE_SCHEMES = new Set(['http', 'https', 'mailto', 'tel', 'img'])
// data: only for images, never text/html. svg is allowed because the pivot renders images solely as
// <img src>, where the browser runs SVG in secure static mode (scripts, handlers and external loads
// are all disabled regardless of content).
const SAFE_DATA_IMAGE = /^data:image\/(svg\+xml|png|jpe?g|gif|webp)[;,]/i
function safeUrl (url) {
  const s = String(url)
  const m = s.match(/^([a-z][a-z0-9+.-]*):/i)
  if (!m) return true
  if (m[1].toLowerCase() === 'data') return SAFE_DATA_IMAGE.test(s)
  return SAFE_SCHEMES.has(m[1].toLowerCase())
}
function sanitizeUrls () {
  return tree => visit(tree, 'element', node => {
    for (const attr of ['href', 'src']) {
      const v = node.properties?.[attr]
      if (typeof v === 'string' && !safeUrl(v)) delete node.properties[attr]
    }
  })
}

function codeDir () {
  return tree => visit(tree, 'element', node => {
    if (node.tagName === 'pre') (node.properties ||= {}).dir = 'ltr'
  })
}

export function toHtml (source, options) {
  const file = processor(options)
    .use(remarkRehype, { handlers })
    .use(stripLoneParagraph)
    .use(sanitizeUrls)
    .use(codeDir)
    .use(rehypeStringify)
    .processSync(source)
  return String(file).trimEnd()
}
