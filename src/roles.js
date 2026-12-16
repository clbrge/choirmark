// ChoirMark role layer.
//
// Turns directive nodes (`:::role` containers, `::role[text]` leaves) into the role-tagged HTML
// pivot, and validates every role name against the document class's closed vocabulary. A role
// outside the vocabulary is an error, never a silently-dropped annotation. See spec/spec.md §6.

import { visit } from 'unist-util-visit'
import { elementRoles, documentClass } from './structure.js'

// The closed role vocabularies, per document class — the frozen interface. Adding or removing a
// role is a breaking spec change. One source of truth; Aldina imports these, never redefines.
// These are the `data-role` roles (semantics HTML has no element for); structural constructs and
// the `elementRoles` floats render to native elements instead (§7).
export const vocabularies = {
  letter: new Set([
    'sender-block', 'recipient-block', 'date', 'subject', 'salutation',
    'closing', 'signature-block', 'enclosures', 'cc', 'postscript'
  ]),
  folio: new Set([
    'abstract', 'refs'
  ]),
  // Deck is the thinnest class — slides are native `<section>` (§9), the spatial layout (archetype,
  // zones) is engine judgment downstream, so only the HTML-less content roles are frozen here.
  deck: new Set([
    'kicker', 'stat', 'callout', 'notes'
  ]),
  ledger: new Set([
    'issuer-block', 'recipient-block', 'document-meta', 'line-items',
    'subtotal', 'discount', 'tax', 'total', 'payment-terms'
  ]),
  brief: new Set([
    'hero', 'stat', 'feature', 'callout', 'cta', 'contact', 'price', 'group'
  ])
}

const DIRECTIVE = new Set(['containerDirective', 'leafDirective'])

// Pivot normalization (rehype stage): a role element whose entire content is a single paragraph
// renders that paragraph's inline content directly, so a one-line role (date, subject, salutation)
// is `<div data-role>text</div>`, never `<div data-role><p>text</p></div>`. A role with two or more
// blocks keeps its paragraphs. Form-independent: `:::date` and `::date[…]` produce the same pivot.
export function stripLoneParagraph () {
  return tree => visit(tree, 'element', node => {
    if (!node.properties || !node.properties['data-role']) return
    const kids = node.children.filter(c => !(c.type === 'text' && !c.value.trim()))
    if (kids.length === 1 && kids[0].type === 'element' && kids[0].tagName === 'p') {
      node.children = kids[0].children
    }
  })
}

// Validate every role name against the document class's closed vocabulary. An unknown role is an
// error, not a silently-dropped annotation, and so is an unknown class. Rendering happens later
// (directiveHandlers in structure.js); this stage only checks. Without a declared class there is no
// vocabulary, so roles pass through unvalidated; the `elementRoles` floats are valid in any class.
const ALLOWED_ATTRIBUTES = new Set(['id', 'class', 'dir'])
const SEGMENT_ATTRIBUTES = new Set(['id', 'class', 'edition', 'rate', 'dir'])
const SLIDE_ATTRIBUTES = new Set(['type', 'title', 'id', 'dir'])
const ZONE_ATTRIBUTES = new Set(['name', 'id', 'dir'])
const DIR_VALUES = new Set(['ltr', 'rtl', 'auto'])

function fail (node, msg) {
  const p = node?.position?.start
  throw new Error(`choirmark: ${msg}${p ? ` (line ${p.line}, column ${p.column})` : ''}`)
}

function checkDir (node, on) {
  if (node.attributes?.dir && !DIR_VALUES.has(node.attributes.dir)) {
    fail(node, `invalid dir "${node.attributes.dir}" on ${on} — allowed: ltr, rtl, auto`)
  }
}

function checkSegment (node, classes) {
  for (const attr of Object.keys(node.attributes || {})) {
    if (!SEGMENT_ATTRIBUTES.has(attr)) {
      fail(node, `unknown attribute "${attr}" on segment — allowed: id, class, edition, rate, dir`)
    }
  }
  checkDir(node, 'segment')
  const klass = node.attributes?.class
  if (!classes.has(klass)) {
    fail(node, `:::segment needs a document class via .class — one of ${[...classes.keys()].join(', ')}`)
  }
  return klass
}

function checkSlide (node) {
  for (const attr of Object.keys(node.attributes || {})) {
    if (!SLIDE_ATTRIBUTES.has(attr)) {
      fail(node, `unknown attribute "${attr}" on slide — allowed: type, title, id, dir`)
    }
  }
  checkDir(node, 'slide')
}

function checkZone (node) {
  for (const attr of Object.keys(node.attributes || {})) {
    if (!ZONE_ATTRIBUTES.has(attr)) {
      fail(node, `unknown attribute "${attr}" on zone — allowed: name, id, dir`)
    }
  }
  checkDir(node, 'zone')
  if (!node.attributes?.name) {
    fail(node, ':::zone needs a slot name via name=')
  }
}

const TABLE_DIRECTIVES = new Set(['table', 'line-items'])
const LINE_ITEMS_ATTRIBUTES = new Set([...ALLOWED_ATTRIBUTES, 'cols'])

function checkRole (node, vocab, klass) {
  const allowed = node.name === 'line-items' ? LINE_ITEMS_ATTRIBUTES : ALLOWED_ATTRIBUTES
  for (const attr of Object.keys(node.attributes || {})) {
    if (!allowed.has(attr)) {
      fail(node, `unknown attribute "${attr}" on ${node.name} — allowed: ${[...allowed].join(', ')}`)
    }
  }
  checkDir(node, node.name)
  if (TABLE_DIRECTIVES.has(node.name) && !node.children.some(c => c.type === 'table')) {
    fail(node, `:::${node.name} needs a table inside it`)
  }
  if (elementRoles.has(node.name)) return
  if (vocab && !vocab.has(node.name)) {
    fail(node, `unknown role "${node.name}" — not in the "${klass}" class vocabulary`)
  }
}

function walkRoles (node, classes, klass, top) {
  for (const child of node.children || []) {
    if (DIRECTIVE.has(child.type)) {
      if (child.name === 'segment') {
        if (!top) fail(child, ':::segment may only appear at the document top level')
        walkRoles(child, classes, checkSegment(child, classes), false)
        continue
      }
      if (child.name === 'slide') {
        checkSlide(child)
        walkRoles(child, classes, klass, false)
        continue
      }
      if (child.name === 'zone') {
        checkZone(child)
        walkRoles(child, classes, klass, false)
        continue
      }
      checkRole(child, classes.get(klass), klass)
    }
    walkRoles(child, classes, klass, false)
  }
}

// `class: composed` declares a document made of segments. It is not a class: it has no roles, and a
// segment cannot name it.
const COMPOSED = 'composed'

// Nodes that put nothing of their own in the document, so they may sit between segments.
const OUTSIDE_SEGMENTS = new Set(['yaml', 'definition', 'footnoteDefinition'])

function checkComposed (tree) {
  const content = tree.children.filter(n => !OUTSIDE_SEGMENTS.has(n.type))
  const stray = content.find(n => !(DIRECTIVE.has(n.type) && n.name === 'segment'))
  if (stray) fail(stray, 'a composed document holds only segments — this content is outside one')
  if (!content.length) fail(tree.children[0], 'a composed document needs at least one :::segment')
}

// The classes a document may use: the five of the spec, plus those the caller supplies as
// { name: [role, …] }. A supplied class never redefines a name the spec defines.
function knownClasses (supplied) {
  const classes = new Map(Object.entries(vocabularies))
  for (const [name, roles] of Object.entries(supplied)) {
    if (name === COMPOSED || classes.has(name)) throw new Error(`choirmark: class "${name}" is defined by the specification and cannot be redefined`)
    classes.set(name, new Set(roles))
  }
  return classes
}

export function choirmarkRoles ({ vocabularies: supplied = {} } = {}) {
  const classes = knownClasses(supplied)
  return tree => {
    const klass = documentClass(tree)
    if (klass === COMPOSED) checkComposed(tree)
    else if (klass !== null && !classes.has(klass)) {
      fail(tree.children[0], `unknown class "${klass}" — one of ${[...classes.keys(), COMPOSED].join(', ')}`)
    }
    walkRoles(tree, classes, klass, true)
  }
}
