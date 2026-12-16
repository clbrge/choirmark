# Changelog

All notable changes to ChoirMark are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/) · Versioning: [SemVer](https://semver.org/).

## [0.4.1] — Heading labels

### Fixed
- A heading with a label (`## Results {#sec:results}`) no longer throws "expected last token to be
  open" under the `development` export condition. The HTML is unchanged.

## [0.4.0] — Set a block's role from the editor

### Added
- `setRoleCommand` in `choirmark/milkdown` — give a block a role, rename it, or take it away, from
  an editor's own interface (a menu, a toolbar). It is called with `{ pos, name }`, where `pos` is the
  position of a block:
  - a plain block and a `name` wraps the block in a `:::name` role block;
  - a role block, a one-line role, or a block inside a role block, and a `name` renames that role in
    place, keeping its attributes;
  - no `name` removes the role: a role block leaves its content, and a one-line role becomes a
    plain paragraph.
  It is part of the `choirmark` set, so `editor.use(choirmark)` registers it.
- `roleOf(state, pos)` in `choirmark/milkdown` — the name of the role the block at `pos` is or sits
  in, or `null`: what a menu needs to show the current role.

## [0.3.0] — Milkdown editor plugin

### Added
- `choirmark/milkdown` — a plugin set for the Milkdown editor, so a `.cmk` file can be edited as rich
  text and saved back without losing meaning. `choirmark` is the whole set, passed to `editor.use()`;
  its parts are exported too: `choirmarkRemark`, `roleBlockSchema`, `roleLineSchema`, `citeSchema`,
  `roleKeymap`, `roleLineInputRule`. `@milkdown/kit` (`^7.23.1`) is an optional peer dependency,
  needed only by this entry point.
- Role blocks and one-line roles are editor nodes: a `:::role` container and a `::role[text]` leaf
  keep their name and attributes through load and save, and a `[@…]` citation is kept as one atom.
- Typing `:::role` then Enter opens a role block, and `:::` then Enter inside one closes it. Typing
  the closing bracket of `::role[text]` makes a one-line role.
- A save through the editor keeps a heading label's colon (`{#sec:method}`) unescaped, and keeps a
  tight list tight and a loose one loose. Every golden fixture is run through a load and a save as a
  test.

### Changed
- `micromark-extension-directive` 4.0.0. Trailing whitespace inside a label is now kept:
  `::date[March 3 ]` carries the space, where it was trimmed. A role name may hold non-ASCII
  letters, so `:::résumé` is read as a role and checked against the class vocabulary, where it was
  left as text.
- `mdast-util-directive` 3.2.1, `unist-util-visit` 5.2.0, `yaml` 2.9.1.

## [0.2.0] — Working parser and HTML pivot

### Added
- Reference implementation of the one deterministic transform — `parse()` returns the role-annotated
  mdast model and `toHtml()` returns the canonical, role-tagged HTML pivot. Both threw in 0.1.0; this
  is the first release where ChoirMark runs.
- Document classes with closed, per-class role vocabularies — `letter`, `folio`, `deck`, `ledger`,
  `brief` — read from the `class:` key in YAML front matter. Exported as `vocabularies` so a consuming
  engine validates against the same frozen sets instead of redefining them. A role outside its class
  vocabulary is an error carrying source line and column, never a silently-dropped annotation.
- Block role directives: `:::role` containers and `::role[text]` leaves. The inline `:role[text]` text
  directive is deliberately off, so `:` is never special in phrasing content and never collides with
  `{#…}` labels or `[@…]` references.
- Structural container directives `segment`, `slide`, `zone` (exported as `structuralDirectives`),
  rendering to `<section>` with `data-*`, validated by their own attribute rules and valid in any class.
- Float directives `figure` and `table` (exported as `elementRoles`), rendering to native
  `<figure>`/`<figcaption>` and `<table>`/`<caption>` rather than a `<div data-role>`.
- Heading id labels — `# Method {#sec:method}` — as an escape-aware micromark construct that tokenizes
  `{#id}` at parse time, so `\{#x\}` stays literal text.
- Cross-references and citations via the `[@…]` grammar: a reserved-prefix key (`fig:`/`tbl:`/`sec:`/
  `ch:`/`eq:`/`lst:`) emits a `cross-reference` anchor, a bare key a `citation` anchor. Anchors are
  unresolved by design — the engine resolves numbers and link text downstream.
- Deck slides: explicit `:::slide` containers rendering to `<section>`. A `#` inside a slide is an
  ordinary heading, never the slide's title.
- Optional `type` on a slide (composition name → `data-slide-type`), for a layout the content cannot
  imply. A theme derives the common compositions — cover, statement, stat, quote, prose — from what a
  slide already holds, and reaches for `type` only for the rest.
- Optional `title` on a slide, forwarded verbatim as `data-title`. When absent, a consuming engine
  derives the slide's title from its most-prominent heading — a consumer concern, since ChoirMark
  forwards what is authored and never a computed value.
- URL sanitization on the pivot: only `http`, `https`, `mailto`, `tel`, `img` schemes survive on
  `href`/`src`, and `data:` only for images (`svg+xml`, `png`, `jpe?g`, `gif`, `webp`). Raw HTML in the
  source is escaped to text, never passed through — no escape hatch out of the role system.
- `PIVOT_CONTRACT_VERSION` (= 1), so a consumer can pin the pivot shape it understands and refuse a
  newer one rather than mis-render.
- `frontMatter()` export — parse the YAML header the way the format and the engine both read it.
- `spec/GUIDE.md` authoring guide, shipped in the published package (`files`).
- Golden fixtures per class under `fixtures/<class>/*.cmk` with sibling `.html`, run as conformance
  tests alongside the spec examples.
- Runtime dependencies: the unified/remark/rehype stack, `remark-gfm`, `remark-frontmatter`,
  the directive extensions, `@benrbray/remark-cite`, and `yaml`.

### Changed
- Dropped class-specific auto-roles (the 0.1.0 §7 design): native constructs — headings, lists,
  blockquotes, tables, code, footnotes — no longer receive an inferred per-class `data-role`
  (`pull-quote`, `numbered-steps`, `metrics-table`, …). They render to their plain HTML element, a
  theme distinguishes them by element + class context, and a deliberate variant such as a pull-quote
  is now an explicit `:::role` the author writes.
- `toHtml(source)` is synchronous and renders the pivot only — themes, layout, pagination, and PDF are
  an engine's job, downstream of the border.
- `spec/spec.md` substantially expanded: document classes, the per-class role model, native structural
  content, folio floats and references, deck slides, ledger, brief and the zone axis, directionality,
  and composition.

## [0.1.0] — Initial public package

### Added
- Initial repository scaffold: reference-implementation stubs (`src/`) and the
  spec-as-conformance-suite harness (`tools/extract-examples.js` + `test/spec.test.js`).
- `spec/spec.md` filled out (consolidated from the engine's format doc): the extension profile,
  roles, structural auto-roles, relational markup, the two densities, and a worked example.
- npm publishing flow: `publishConfig` with provenance, `release-it` config (CHANGELOG-gated
  bump, tag, GitHub Release), and GitHub Actions for lint/test and OIDC trusted publishing.
- `README.md`.
