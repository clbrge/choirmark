import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body><div id="editor"></div></body></html>', { pretendToBeVisual: true })
for (const key of ['window', 'document', 'navigator', 'Node', 'HTMLElement', 'Element', 'DOMParser', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'CustomEvent', 'Event']) {
  Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true })
}
for (const fn of ['addEventListener', 'removeEventListener', 'dispatchEvent']) globalThis[fn] = dom.window[fn].bind(dom.window)

const { Editor, rootCtx, defaultValueCtx, editorViewCtx, serializerCtx } = await import('@milkdown/kit/core')
const { commonmark } = await import('@milkdown/kit/preset/commonmark')
const { gfm } = await import('@milkdown/kit/preset/gfm')
const { choirmark } = await import('../src/milkdown/index.js')
const { toHtml } = await import('../src/index.js')

const save = async (markdown) => {
  const editor = Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, document.getElementById('editor'))
      ctx.set(defaultValueCtx, markdown)
    })
    .use(commonmark)
    .use(gfm)
    .use(choirmark)
  await editor.create()
  const out = editor.action((ctx) => ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc))
  await editor.destroy()
  return out
}

const FRONT_MATTER = /^---\n[\s\S]*?\n---\n/
const dir = new URL('../fixtures/', import.meta.url)
const documents = [
  ...readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.cmk')).map((f) => new URL(f, dir)),
  new URL('../examples/letter.cmk', import.meta.url)
]

for (const file of documents) {
  test(`a save through Milkdown keeps the meaning of ${file.pathname.split('/').slice(-2).join('/')}`, async () => {
    const source = readFileSync(file, 'utf8')
    const frontMatter = source.match(FRONT_MATTER)?.[0] ?? ''
    const once = await save(source.slice(frontMatter.length))
    assert.equal(toHtml(frontMatter + once), toHtml(source))
    assert.equal(await save(once), once)
  })
}

test('a tight list stays tight and a loose one loose', async () => {
  assert.equal(await save('- one\n- two\n'), '* one\n* two\n')
  assert.equal(await save('- one\n\n- two\n'), '* one\n\n* two\n')
})

test('a heading label keeps its colon', async () => {
  assert.equal(await save('# Method {#sec:method}\n'), '# Method {#sec:method}\n')
})

const open = async (markdown) => {
  const editor = Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, document.getElementById('editor'))
      ctx.set(defaultValueCtx, markdown)
    })
    .use(commonmark)
    .use(gfm)
    .use(choirmark)
  await editor.create()
  const view = editor.action((ctx) => ctx.get(editorViewCtx))
  const { TextSelection } = await import('@milkdown/kit/prose/state')
  const emptyLastLine = () => {
    view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)))
    const { $from } = view.state.selection
    view.dispatch(view.state.tr.delete($from.start(), $from.end()))
  }
  const type = (text) => {
    for (const char of text) {
      const { from, to } = view.state.selection
      if (!view.someProp('handleTextInput', (f) => f(view, from, to, char))) view.dispatch(view.state.tr.insertText(char))
    }
  }
  const enter = () => {
    const event = new dom.window.KeyboardEvent('keydown', { key: 'Enter' })
    if (!view.someProp('handleKeyDown', (f) => f(view, event))) throw new Error('Enter was not handled')
  }
  const saved = () => editor.action((ctx) => ctx.get(serializerCtx)(view.state.doc))
  return { editor, emptyLastLine, type, enter, saved }
}

test('typing :::role then Enter opens a role block, and ::: then Enter closes it', async () => {
  const e = await open('Intro\n\nx')
  e.emptyLastLine()
  e.type(':::sender-block')
  e.enter()
  e.type('Martine Carole')
  e.enter()
  e.type(':::')
  e.enter()
  e.type('Dear Ms. Rivera,')
  const md = e.saved()
  await e.editor.destroy()
  assert.equal(md, 'Intro\n\n:::sender-block\nMartine Carole\n:::\n\nDear Ms. Rivera,\n')
})

test('typing the closing bracket of ::role[text] makes a one-line role', async () => {
  const e = await open('Intro\n\nx')
  e.emptyLastLine()
  e.type('::date[March 3, 2026]')
  const md = e.saved()
  await e.editor.destroy()
  assert.equal(md, 'Intro\n\n::date[March 3, 2026]\n')
})
