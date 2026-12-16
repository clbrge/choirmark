// Structural layer — the constructs that render to a semantic HTML element rather than a
// `data-role` div, plus the labels that anchor cross-references. See spec/spec.md §7–§8.

import { directive } from 'micromark-extension-directive'
import { directiveFromMarkdown } from 'mdast-util-directive'
import { toHast } from 'mdast-util-to-hast'
import { visit } from 'unist-util-visit'
import { parse as parseYaml } from 'yaml'

// The YAML front matter of a raw document, parsed once so format and engine read it the same way.
export function frontMatter (src) {
  const m = String(src).match(/^---\r?\n([\s\S]*?)\r?\n---/)
  return m ? (parseYaml(m[1]) || {}) : {}
}

// The document class, read from the YAML front matter. Drives per-class behavior (role vocabulary
// validation in roles.js, slide sectioning below).
export function documentClass (tree) {
  const fm = tree.children.find(n => n.type === 'yaml')
  if (!fm) return null
  return (parseYaml(fm.value) || {}).class || null
}

// Block directives only — `:::role` (container) and `::role[text]` (leaf). The inline `:role[text]`
// text directive is deliberately OFF: it claimed any `:word` in phrasing content at parse time,
// colliding with `{#sec:method}` heading labels and `[@sec:x]` cross-references (the `:` namespace).
// With it gone, `:` is never special inline — labels and refs survive untouched, and a stray
// `cache:value` in prose is just text. Inline semantics go through `[@…]` (§8), not directives.
export function blockDirectives () {
  const data = this.data()
  const micromarkExtensions = data.micromarkExtensions || (data.micromarkExtensions = [])
  const fromMarkdownExtensions = data.fromMarkdownExtensions || (data.fromMarkdownExtensions = [])
  const ext = directive()
  delete ext.text
  micromarkExtensions.push(ext)
  fromMarkdownExtensions.push(directiveFromMarkdown())
}

// Directive names that map to a semantic element instead of `<div data-role>`: a float carries
// an image or a table plus a caption, and HTML already has `<figure>`/`<figcaption>` for that.
// `roles.js` skips these so they aren't double-tagged.
export const elementRoles = new Set(['figure', 'table'])

// Container directives validated by their own attribute rules (roles.js), never against a class role
// vocabulary — valid in any document, like elementRoles. Exported for a consuming engine to mirror.
export const structuralDirectives = new Set(['segment', 'slide', 'zone'])

// mdast → hast handlers for role directives — the one place a directive becomes HTML. A `figure`
// renders to native `<figure><img><figcaption>`, a `table` to native `<table><caption>` (the id
// prefix fig:/tbl: carries the float kind for downstream numbering); every other role name is a
// `<div data-role>`. `roles.js` validates names against the class vocabulary upstream; this only
// renders. ChoirMark emits the labeled float, never the number.
//
// The caption is everything in the float but `omit`, the image or the table itself. Text that shares a
// paragraph with the image belongs to it, and two paragraphs are kept apart by a space.
function caption (state, node, omit, tagName) {
  const inline = node.children
    .filter(c => c !== omit && c.children)
    .map(c => trimInline(c.children.filter(k => k !== omit)))
    .filter(children => children.length)
    .flatMap((children, i) => i ? [{ type: 'text', value: ' ' }, ...children] : children)
  if (!inline.length) return null
  return { type: 'element', tagName, properties: {}, children: state.all({ children: inline }) }
}

function trimInline (nodes) {
  const inner = nodes.slice(nodes.findIndex(n => !isBlank(n)), nodes.findLastIndex(n => !isBlank(n)) + 1)
  return inner.map((n, i) => {
    if (n.type !== 'text') return n
    let value = n.value
    if (i === 0) value = value.trimStart()
    if (i === inner.length - 1) value = value.trimEnd()
    return { ...n, value }
  })
}

const isBlank = n => n.type === 'break' || (n.type === 'text' && !n.value.trim())

function directiveToHast (state, node) {
  const attrs = node.attributes || {}
  const id = attrs.id

  if (node.name === 'segment') {
    const properties = { 'data-class': attrs.class }
    if (id) properties.id = id
    if (attrs.edition) properties['data-edition'] = attrs.edition
    if (attrs.rate) properties['data-rate'] = attrs.rate
    if (attrs.dir) properties.dir = attrs.dir
    return { type: 'element', tagName: 'section', properties, children: state.all(node) }
  }

  if (node.name === 'slide') {
    const properties = {}
    if (attrs.type) properties['data-slide-type'] = attrs.type
    if (attrs.title) properties['data-title'] = attrs.title
    if (id) properties.id = id
    if (attrs.dir) properties.dir = attrs.dir
    return { type: 'element', tagName: 'section', properties, children: state.all(node) }
  }

  if (node.name === 'zone') {
    const properties = { 'data-zone': attrs.name }
    if (id) properties.id = id
    if (attrs.dir) properties.dir = attrs.dir
    return { type: 'element', tagName: 'section', properties, children: state.all(node) }
  }

  if (node.name === 'figure') {
    const imgPara = node.children.find(c => c.type === 'paragraph' && c.children?.some(k => k.type === 'image'))
    const img = imgPara?.children.find(k => k.type === 'image')
    const figcaption = caption(state, node, img, 'figcaption')
    const children = []
    if (img) children.push(state.one(img, node))
    if (figcaption) children.push(figcaption)
    const properties = id ? { id } : {}
    if (attrs.dir) properties.dir = attrs.dir
    return { type: 'element', tagName: 'figure', properties, children }
  }

  if (node.name === 'table') {
    const source = node.children.find(c => c.type === 'table')
    const table = state.one(source, node)
    if (id) table.properties.id = id
    if (attrs.dir) table.properties.dir = attrs.dir
    const cap = caption(state, node, source, 'caption')
    if (cap) table.children.unshift(cap)
    return table
  }

  if (node.name === 'line-items') {
    const source = node.children.find(c => c.type === 'table')
    const table = state.one(source, node)
    table.properties = { ...table.properties, 'data-role': 'line-items', ...(id ? { id } : {}), ...(attrs.cols ? { 'data-cols': attrs.cols } : {}), ...(attrs.dir ? { dir: attrs.dir } : {}) }
    return table
  }

  const properties = { 'data-role': node.name }
  if (id) properties.id = id
  if (attrs.class) properties.className = attrs.class.split(/\s+/).filter(Boolean)
  properties.dir = attrs.dir || 'auto'
  return { type: 'element', tagName: 'div', properties, children: state.all(node) }
}

// Notes are numbered and listed per segment, so a segment converts as a document of its own. Its notes
// come first among the definitions, because the first one with a given label is used: two segments can
// each have a `[^1]`. Every id the notes add carries the segment's position, so none repeats.
function segmentToHast (state, node, parent) {
  const position = parent.children.filter(c => c.name === 'segment').indexOf(node) + 1
  const clobberPrefix = `user-content-${position}-`
  const children = [...state.definitionById.values(), ...node.children, ...state.footnoteById.values()]
  const section = toHast({ ...node, children }, {
    ...state.options,
    clobberPrefix,
    handlers: { ...state.options.handlers, containerDirective: directiveToHast, leafDirective: directiveToHast }
  })
  const label = clobberPrefix + 'footnote-label'
  visit(section, 'element', el => {
    if (el.properties.dataFootnoteRef) el.properties.ariaDescribedBy = [label]
    if (el.properties.dataFootnotes) el.children[0].properties.id = label
  })
  return section
}

function topLevelToHast (state, node, parent) {
  return node.name === 'segment' ? segmentToHast(state, node, parent) : directiveToHast(state, node)
}

export const directiveHandlers = {
  containerDirective: topLevelToHast,
  leafDirective: topLevelToHast
}
