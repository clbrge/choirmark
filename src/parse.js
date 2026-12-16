// Parse a ChoirMark (.cmk) source string into a document model.
//
// ChoirMark is CommonMark (via remark) plus a fixed extension profile: front matter, GFM, and
// block directives (`:::role` containers, `::role[text]` leaves) carrying a closed
// role vocabulary. Raw HTML is off — content cannot bypass the role system. See spec/spec.md.

import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkFrontmatter from 'remark-frontmatter'
import remarkGfm from 'remark-gfm'
import { citePlugin } from '@benrbray/remark-cite'
import { choirmarkRoles } from './roles.js'
import { references } from './references.js'
import { blockDirectives } from './structure.js'
import { headingAttributes } from './attributes.js'

// The reader half of the pipeline: source → role-annotated mdast. `toHtml` extends this with the
// rehype stages to reach the HTML pivot; both share one definition so they cannot drift.
export function processor (options) {
  return unified()
    .use(remarkParse)
    .use(remarkFrontmatter, ['yaml'])
    .use(remarkGfm)
    .use(blockDirectives)
    .use(headingAttributes)
    .use(citePlugin)
    .use(choirmarkRoles, options)
    .use(references)
}

export function parse (source, options) {
  const p = processor(options)
  return p.runSync(p.parse(source))
}
