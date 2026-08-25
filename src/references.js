// Cross-references and citations — the inline `[@…]` grammar (tokenized into `cite` nodes by
// remark-cite) becomes unresolved, role-tagged anchors. A key with a reserved prefix
// (`fig:`/`tbl:`/`sec:`/`ch:`/`eq:`/`lst:`) is a cross-reference to a labeled target; a bare key is a
// citation against the bibliography. ChoirMark emits the anchor; the engine resolves the number and
// link text downstream (§8) — nothing in the pivot is a generated number.

import { visit } from 'unist-util-visit'

const XREF_PREFIX = /^(?:fig|tbl|sec|ch|eq|lst):/

function anchor (key) {
  return XREF_PREFIX.test(key)
    ? { type: 'link', url: '#' + key, children: [], data: { hProperties: { 'data-role': 'cross-reference' } } }
    : { type: 'link', url: '#ref-' + key, children: [], data: { hProperties: { 'data-role': 'citation', 'data-key': key } } }
}

export function references () {
  return tree => visit(tree, 'cite', (node, index, parent) => {
    const anchors = (node.data?.citeItems || []).map(item => anchor(item.key))
    parent.children.splice(index, 1, ...anchors)
    return index + anchors.length
  })
}
