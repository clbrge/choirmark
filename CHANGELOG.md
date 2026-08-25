# Changelog

All notable changes to ChoirMark are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/) · Versioning: [SemVer](https://semver.org/).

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
