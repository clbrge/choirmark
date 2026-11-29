import { $command, $inputRule, $node, $remark, $shortcut } from '@milkdown/kit/utils'
import { InputRule } from '@milkdown/kit/prose/inputrules'
import { TextSelection } from '@milkdown/kit/prose/state'
import { directiveToMarkdown } from 'mdast-util-directive'
import { citePlugin } from '@benrbray/remark-cite'

import { blockDirectives } from '../structure.js'

// ChoirMark has no inline roles, so the writer's `:` escape for them would only damage `{#sec:x}` labels.
function choirmarkMarkdown () {
  blockDirectives.call(this)
  const writer = directiveToMarkdown()
  writer.unsafe = writer.unsafe.filter((rule) => !(rule.character === ':' && rule.inConstruct?.includes('phrasing')))
  const data = this.data()
  ;(data.toMarkdownExtensions ||= []).push(writer)
  citePlugin.call(this)
}

export const choirmarkRemark = $remark('choirmarkMarkdown', () => choirmarkMarkdown)

const attrsOf = (dom) => ({ name: dom.dataset.role, attributes: JSON.parse(dom.dataset.attributes) })

export const roleBlockSchema = $node('cmk_role_block', () => ({
  content: 'block*',
  group: 'block',
  defining: true,
  attrs: { name: { default: '' }, attributes: { default: {} } },
  parseDOM: [{ tag: 'div[data-cmk-block]', getAttrs: attrsOf }],
  toDOM: (node) => ['div', { 'data-cmk-block': '', 'data-role': node.attrs.name, 'data-attributes': JSON.stringify(node.attrs.attributes) }, 0],
  parseMarkdown: {
    match: (node) => node.type === 'containerDirective',
    runner: (state, node, type) => {
      state.openNode(type, { name: node.name, attributes: node.attributes ?? {} }).next(node.children).closeNode()
    }
  },
  toMarkdown: {
    match: (node) => node.type.name === 'cmk_role_block',
    runner: (state, node) => {
      state.openNode('containerDirective', undefined, { name: node.attrs.name, attributes: node.attrs.attributes }).next(node.content).closeNode()
    }
  }
}))

export const roleLineSchema = $node('cmk_role_line', () => ({
  content: 'inline*',
  group: 'block',
  defining: true,
  attrs: { name: { default: '' }, attributes: { default: {} } },
  parseDOM: [{ tag: 'div[data-cmk-line]', getAttrs: attrsOf }],
  toDOM: (node) => ['div', { 'data-cmk-line': '', 'data-role': node.attrs.name, 'data-attributes': JSON.stringify(node.attrs.attributes) }, 0],
  parseMarkdown: {
    match: (node) => node.type === 'leafDirective',
    runner: (state, node, type) => {
      state.openNode(type, { name: node.name, attributes: node.attributes ?? {} }).next(node.children).closeNode()
    }
  },
  toMarkdown: {
    match: (node) => node.type.name === 'cmk_role_line',
    runner: (state, node) => {
      state.openNode('leafDirective', undefined, { name: node.attrs.name, attributes: node.attrs.attributes }).next(node.content).closeNode()
    }
  }
}))

export const citeSchema = $node('cmk_cite', () => ({
  inline: true,
  group: 'inline',
  atom: true,
  attrs: { value: { default: '' }, items: { default: [] } },
  parseDOM: [{ tag: 'span[data-cmk-cite]', getAttrs: (dom) => ({ value: dom.textContent, items: JSON.parse(dom.dataset.items) }) }],
  toDOM: (node) => ['span', { 'data-cmk-cite': '', 'data-items': JSON.stringify(node.attrs.items) }, node.attrs.value],
  parseMarkdown: {
    match: (node) => node.type === 'cite',
    runner: (state, node, type) => {
      state.addNode(type, { value: node.value, items: node.data?.citeItems ?? [] })
    }
  },
  toMarkdown: {
    match: (node) => node.type.name === 'cmk_cite',
    runner: (state, node) => {
      state.addNode('cite', undefined, node.attrs.value, { data: { citeItems: node.attrs.items } })
    }
  }
}))

const NAME = '[a-z][a-z0-9-]*'
const OPEN_BLOCK = new RegExp(`^:::(${NAME})$`)
const ONE_LINE = new RegExp(`^::(${NAME})\\[([^\\]]*)\\]$`)

const atEndOfParagraph = ({ selection: { $from, empty } }) =>
  empty && $from.parent.type.name === 'paragraph' && $from.parentOffset === $from.parent.content.size

const openRoleBlock = (ctx) => (state, dispatch) => {
  if (!atEndOfParagraph(state)) return false
  const { $from } = state.selection
  const open = OPEN_BLOCK.exec($from.parent.textContent)
  if (!open) return false
  if (dispatch) {
    const block = roleBlockSchema.type(ctx).create({ name: open[1], attributes: {} }, state.schema.nodes.paragraph.create())
    const tr = state.tr.replaceWith($from.before(), $from.after(), block)
    dispatch(tr.setSelection(TextSelection.create(tr.doc, $from.before() + 2)).scrollIntoView())
  }
  return true
}

const closeRoleBlock = (state, dispatch) => {
  if (!atEndOfParagraph(state)) return false
  const { $from } = state.selection
  if ($from.parent.textContent !== ':::') return false
  let depth = $from.depth - 1
  while (depth > 0 && $from.node(depth).type.name !== 'cmk_role_block') depth--
  if (depth === 0) return false
  if (dispatch) {
    const tr = state.tr.delete($from.before(), $from.after())
    const after = tr.mapping.map($from.after(depth))
    tr.insert(after, state.schema.nodes.paragraph.create())
    dispatch(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView())
  }
  return true
}

export const roleKeymap = $shortcut((ctx) => ({
  OpenRoleBlock: { key: 'Enter', onRun: () => openRoleBlock(ctx), priority: 100 },
  CloseRoleBlock: { key: 'Enter', onRun: () => closeRoleBlock, priority: 100 }
}))

export const roleLineInputRule = $inputRule((ctx) => new InputRule(ONE_LINE, (state, match, start) => {
  const $start = state.doc.resolve(start)
  if ($start.parent.type.name !== 'paragraph') return null
  const line = roleLineSchema.type(ctx).create({ name: match[1], attributes: {} }, match[2] ? state.schema.text(match[2]) : null)
  const tr = state.tr.replaceWith($start.before(), $start.after(), line)
  return tr.setSelection(TextSelection.create(tr.doc, $start.before() + 1 + line.content.size))
}))

const ROLE_NODES = new Set(['cmk_role_block', 'cmk_role_line'])

const roleHolding = (state, pos) => {
  const node = state.doc.nodeAt(pos)
  if (ROLE_NODES.has(node.type.name)) return { pos, node }
  const $inside = state.doc.resolve(pos + 1)
  for (let depth = $inside.depth - 1; depth > 0; depth--) {
    if ($inside.node(depth).type.name === 'cmk_role_block') return { pos: $inside.before(depth), node: $inside.node(depth) }
  }
  return null
}

export const roleOf = (state, pos) => roleHolding(state, pos)?.node.attrs.name ?? null

const unwrapped = (state, { node }) => node.type.name === 'cmk_role_line'
  ? state.schema.nodes.paragraph.create(null, node.content)
  : node.content

export const setRoleCommand = $command('SetRole', (ctx) => ({ pos, name } = {}) => (state, dispatch) => {
  const held = roleHolding(state, pos)
  if (!held && !name) return false
  if (dispatch) {
    const tr = held
      ? name
        ? state.tr.setNodeMarkup(held.pos, null, { ...held.node.attrs, name })
        : state.tr.replaceWith(held.pos, held.pos + held.node.nodeSize, unwrapped(state, held))
      : state.tr.replaceWith(pos, pos + state.doc.nodeAt(pos).nodeSize,
        roleBlockSchema.type(ctx).create({ name, attributes: {} }, state.doc.nodeAt(pos)))
    dispatch(tr.scrollIntoView())
  }
  return true
})

export const choirmark = [
  choirmarkRemark,
  setRoleCommand,
  roleKeymap,
  roleLineInputRule,
  roleBlockSchema,
  roleLineSchema,
  citeSchema
].flat()
