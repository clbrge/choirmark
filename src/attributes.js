// Heading id labels as a real micromark construct — `# Method {#sec:method}` → `<h1 id="sec:method">`.
//
// This tokenizes `{#id}` at parse time rather than regex-stripping it afterwards, so it is
// escape-aware and intent-respecting: `\{#x\}` never starts the construct (the escaped brace is
// consumed as a character escape first), so an author can write a literal `{#x}` in a heading. The
// construct only fires when `{#id}` ends the line (a trailing label, Pandoc-style) and is preceded by
// whitespace; otherwise the brace is ordinary text. id chars: letters, digits, and `_ : . -`.

import { markdownLineEnding, markdownSpace } from 'micromark-util-character'

const isIdChar = code =>
  code !== null && code > 0 &&
  /[A-Za-z0-9_:.-]/.test(String.fromCharCode(code))

function tokenize (effects, ok, nok) {
  const self = this

  return start

  function start (code) {
    const before = self.previous
    if (before !== null && !markdownSpace(before) && !markdownLineEnding(before)) return nok(code)
    effects.enter('headingAttribute')
    effects.enter('headingAttributeMarker')
    effects.consume(code) // {
    return marker
  }

  function marker (code) {
    if (code !== 35) return nok(code) // #
    effects.consume(code)
    effects.exit('headingAttributeMarker')
    return idStart
  }

  function idStart (code) {
    if (!isIdChar(code)) return nok(code)
    effects.enter('headingAttributeId')
    effects.consume(code)
    return id
  }

  function id (code) {
    if (code === 125) { // }
      effects.exit('headingAttributeId')
      effects.enter('headingAttributeMarker')
      effects.consume(code)
      effects.exit('headingAttributeMarker')
      return end
    }
    if (!isIdChar(code)) return nok(code)
    effects.consume(code)
    return id
  }

  function end (code) {
    if (code !== null && !markdownLineEnding(code)) return nok(code)
    effects.exit('headingAttribute')
    return ok(code)
  }
}

const construct = { name: 'headingAttribute', tokenize }

// Register the construct on `{` (code 123) in inline content, and an mdast extension that attaches the
// parsed id to the open block (the heading, or any block the label trails). No mdast node is created
// for the label, so its text never reaches the output.
export function headingAttributes () {
  const data = this.data()
  const micromarkExtensions = data.micromarkExtensions || (data.micromarkExtensions = [])
  const fromMarkdownExtensions = data.fromMarkdownExtensions || (data.fromMarkdownExtensions = [])

  micromarkExtensions.push({ text: { 123: construct } })
  fromMarkdownExtensions.push({
    exit: {
      headingAttributeId (token) {
        const node = this.stack[this.stack.length - 1]
        if (!node) return
        node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id: this.sliceSerialize(token) } }
        // Drop the separator space the label sat behind (it is label syntax, not content).
        const last = node.children?.[node.children.length - 1]
        if (last?.type === 'text') last.value = last.value.replace(/\s+$/, '')
      }
    }
  })
}
