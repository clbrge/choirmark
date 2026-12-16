# ChoirMark Specification

**Version:** 0.5 · **Status:** draft — the syntax is not yet frozen.

> Licensed CC BY-SA 4.0 (see [`spec/LICENSE`](LICENSE)). The reference implementation is MIT.

## 1. Introduction

ChoirMark is an open format for **documents** — letters, reports, decks — as opposed to web pages. It
keeps a document's **content and meaning** separate from its **presentation**: the source carries what
each part *is* (a date, a sender, a slide title), and a theme decides how it *looks*.

A ChoirMark document is a [CommonMark](https://spec.commonmark.org/) document extended with a fixed,
named profile of constructs for assigning **roles** to content (§4). The profile is adopted
explicitly — nothing outside it is ChoirMark. This specification defines the extensions and the
canonical rendering to the HTML pivot; it includes CommonMark by normative reference rather than
restating it. It does **not** define how roles are *inferred* from unmarked content (loose →
resolved), nor how a document is themed, paginated, or judged — those are engine concerns, downstream
of this specification (§2).

This is a draft. Sections marked _TODO_ are not yet complete.

## 2. Scope — the HTML pivot

ChoirMark owns exactly one transformation: a **resolved** `.cmk` document → a **canonical, role-tagged
HTML pivot**. That transformation is deterministic, theme-free, and judgment-free — the same way
CommonMark stops at HTML and says nothing about CSS or whether a page looks good.

```
resolved .cmk ──[ChoirMark]──▶ role-tagged HTML ──[engine]──▶ themed forme ──▶ gate ──▶ PDF
                                ▲ the pivot = the border ▲
```

The role-tagged HTML is **normative**: `:::date` → `<div data-role="date">…</div>` is fixed by this
spec, so every implementation and every theme can rely on it. A consuming engine (such as Aldina)
reads the pivot; nothing reaches back across the border.

The pivot is the role-tagged **content** — a fragment. The document root and its metadata (`data-class`,
`data-type`) are supplied by the consuming engine from the front matter, not emitted by ChoirMark.
_(Class is a property of a **segment**, not the document — a document may be a sequence of class-segments
(composition), single-class being the one-segment case. A self-describing pivot would therefore carry
`data-class` per segment, never as one document root; see §16.)_

**In scope (ChoirMark):** the syntax, the role vocabulary and classes (the frozen interface), and the
resolved-`.cmk` → HTML mapping with its conformance examples.

**Out of scope (the engine):** inferring roles for *unmarked* content, applying a theme, the quality
gate, repair, and projection to PDF. The litmus: if a step needs a **theme** or a **judgment**, it is
downstream of the border.

A theme may only *style existing roles* — it can never invent one. A new role or class is a **spec**
change, never a theme feature; that is what keeps the interface frozen.

## 3. How to read this spec

The specification is also the conformance suite. Throughout, examples are given as an input and the
HTML it must produce, separated by a single `.`:

````example
# Notice of Termination
.
<h1>Notice of Termination</h1>
````

The block above is one such example: ChoirMark, inheriting CommonMark, renders an ATX heading as an
`<h1>`. `tools/extract-examples.js` lifts every example into `test/spec.test.js`, so the spec and any
implementation cannot drift; an implementation in any language can run the same examples by parsing
this file.

## 4. The extension profile

ChoirMark is CommonMark with exactly the following extensions ON; everything else — notably raw
HTML/TeX — is OFF:

`````
+frontmatter             YAML front matter (document class, page/title fields)
+directives              :::role block role · ::role[text] single-line role · attrs {#id .class}
+heading_attributes      # Heading {#id}  (the cross-reference anchor, §8)
+gfm_tables              pipe tables
+gfm_footnotes           text[^id] / [^id]: …
+gfm_strikethrough       ~~text~~
+gfm_task_lists          - [ ] open · - [x] done
+gfm_autolinks           a bare URL or e-mail address is a link
+citations               [@key] citation · [@fig:x] [@sec:x] [@tbl:x] cross-reference (§8)
-raw_html                NO escape hatch — content cannot bypass the role system
-raw_tex
-html_in_markdown
`````

Directives are **block-only** — there is no inline `:role[text]` form (§6). The `:::role`/`::role[text]`
syntax and `{#id}` attributes are realized as micromark constructs; citations and cross-references use
the `[@…]` grammar.

The five `gfm_` extensions are those of [GitHub Flavored Markdown](https://github.github.com/gfm/), and
each renders to its native element:

````example
The fee is ~~$1,900~~ $1,800, see https://example.com/fees.
.
<p>The fee is <del>$1,900</del> $1,800, see <a href="https://example.com/fees">https://example.com/fees</a>.</p>
````

````example
- [x] Contract signed
- [ ] Deposit paid
.
<ul class="contains-task-list">
<li class="task-list-item"><input type="checkbox" checked disabled> Contract signed</li>
<li class="task-list-item"><input type="checkbox" disabled> Deposit paid</li>
</ul>
````

Raw HTML has no escape hatch: it is rendered as literal text, never passed through and never silently
dropped, so content cannot bypass the role system.

````example
A <b>bold</b> claim.
.
<p>A &#x3C;b>bold&#x3C;/b> claim.</p>
````

**Link and image URLs** are restricted to safe schemes — `http`, `https`, `mailto`, `tel`, `img`, and
relative references. A `data:` URL is kept only when it holds an image (`svg+xml`, `png`, `jpeg`, `gif`,
`webp`). Any other URL (notably `javascript:`) is **dropped** from the pivot, so a rendered document
cannot carry script through a link or image.

A **role** is the *name* of a directive (§6), and `{#id .class}` attributes attach to it as a separate
axis. The reference implementation realizes this profile with [remark](https://github.com/remarkjs/remark)
(`remark-frontmatter`, `remark-gfm`, `remark-cite`, and block-only directive and heading-attribute
constructs) over micromark's CommonMark core, rendering to the HTML pivot through rehype. Whether an
implementation reuses that toolchain or writes its own reader is an implementation detail — **the syntax
above is the contract.** The figures, table captions, cross-references, and citations of the folio
relational layer are specified in §8.

## 5. Documents and classes

A ChoirMark document declares its **class** in the front matter:

````example
---
class: letter
---

::date[March 3, 2026]
.
<div data-role="date" dir="auto">March 3, 2026</div>
````

The class — `letter`, `folio`, `deck`, `ledger`, or `brief` — fixes the **closed set of roles** available (§6). A
role not in the class's vocabulary is an error, never silently dropped. The vocabulary below is the
**frozen interface** every theme and implementation relies on; adding or removing a role is a breaking
change to this specification. (How those roles *look* is a theme's job, downstream.) A `.cmk` with **no**
declared class is a *fragment* — its constructs still render, but vocabulary enforcement is off; a
complete document declares a class. (Many examples in this spec are class-less fragments.) A document
made of several classes declares **`class: composed`** (§16). Any other class is an **error**, not a
fragment.

An implementation may let its caller supply further classes, each with its own closed vocabulary, for
documents private to an application. Such a class is not part of ChoirMark: no theme or other
implementation knows it, and it cannot redefine one of the five, or `composed`.

A class may also carry a loose **`type`** (e.g. `type: proforma` for a ledger) in the front matter.
Unlike a role it is **free-form and not validated** — a hint a *theme* may use to vary the design
within a class; ChoirMark does not interpret it (only `class` selects the role vocabulary). A new
*role* is a spec change; a new *type* is not.

Five directive names are **cross-class** — they render to a semantic element rather than a `data-role`
div, and are valid in any class: the floats `figure` → `<figure>` and `table` → `<table>` (§8), and the
containers `slide` (§9), `zone` (§11), and `segment` (§16) → `<section>`.

### 5.1 letter

Business and personal correspondence. The body (paragraphs, lists) is plain markdown (§7); only the
envelope and closing carry roles:

| role | meaning |
|---|---|
| `sender-block` | who the letter is from — name, title, org, address |
| `recipient-block` | the inside address — who it is to |
| `date` | date of writing |
| `subject` | subject / RE line |
| `salutation` | the greeting |
| `closing` | the complimentary close |
| `signature-block` | signer identity below the close |
| `enclosures` | enclosure notation |
| `cc` | carbon-copy notation |
| `postscript` | postscript |

### 5.2 folio

Reports, papers, books. Headings, floats, footnotes, and cross-references are structural (§7–§8); the
two roles are the semantics no element carries:

| role | meaning |
|---|---|
| `abstract` | the document abstract |
| `refs` | the bibliography slot, filled by the engine (§8) |

### 5.3 deck

Slide presentations. Each slide is an explicit `:::slide` container carrying an optional `type`
(composition) and `title` (§9); how a slide lays out is the theme's. The roles are the HTML-less slide
semantics:

| role | meaning |
|---|---|
| `kicker` | an eyebrow / label above a title |
| `stat` | a hero number / metric |
| `callout` | a takeaway or highlighted statement |
| `notes` | speaker notes (absent from the slide projection) |

### 5.4 ledger

Itemized financial instruments (invoices, statements, receipts…). The arithmetic is engine judgment,
not the pivot (§10); these roles tag the cells:

| role | meaning |
|---|---|
| `issuer-block` | the biller — who the instrument is from |
| `recipient-block` | the bill-to party |
| `document-meta` | number, issue / due dates, terms |
| `line-items` | the itemized table — the calc spine (a `<table>`) |
| `subtotal` | sum of the line items |
| `discount` | a reduction applied to the subtotal |
| `tax` | tax charged |
| `total` | the amount due |
| `payment-terms` | remittance terms / notes |

### 5.5 brief

Designed single-page documents (product one-pagers, fact sheets, sell-sheets, case studies, menus) —
one composed surface that must fit with no pagination. The composed layout is engine judgment (§11);
these roles tag the content:

| role | meaning |
|---|---|
| `hero` | the lead / cover block — identity, headline, tagline |
| `stat` | a proof number / headline metric |
| `feature` | a named capability or selling point |
| `callout` | a benefit or highlighted value statement |
| `cta` | the call-to-action — the next step |
| `contact` | the contact / identity block |
| `price` | a price amount |
| `group` | a generic placement group — content (usually native) with no more specific role |

## 6. Roles

A **role** is the *name* of a directive, drawn from the document class's closed vocabulary. Roles are
**block-level only** — there are two forms, both producing a `<div data-role>` (`line-items` alone
renders to a tagged `<table>`, §10):

| scope | syntax | → HTML pivot |
|-------|--------|--------------|
| block (multi-line) | `:::<role>` … `:::` | `<div data-role="<role>">…</div>` |
| block (single line) | `::<role>[text]` | `<div data-role="<role>">text</div>` |

There is deliberately **no inline (`:<role>[text]`) form**: an inline `:word` tokenizer would claim
every colon in phrasing content, colliding with `{#sec:x}` labels and `[@…]` references (§8). Inline
semantics are carried by `[@…]` (§8), not by roles.

A block role is a container directive; its content is ordinary flow content rendered inside the `<div>`.
When that content is a single paragraph — as in a one-line dateline — the paragraph is unwrapped, so the
role carries its text directly:

````example
:::date
March 3, 2026
:::
.
<div data-role="date" dir="auto">March 3, 2026</div>
````

A role whose content is genuinely more than one block keeps those blocks:

````example
:::closing
Sincerely,

Dana Cole
:::
.
<div data-role="closing" dir="auto"><p>Sincerely,</p><p>Dana Cole</p></div>
````

The leaf form `::<role>[text]` is single-line sugar — it produces the same pivot as a one-line
container, so the two are interchangeable:

````example
::subject[RE: Service renewal #SA-2291]
.
<div data-role="subject" dir="auto">RE: Service renewal #SA-2291</div>
````

Rules:

- A role **must** be a known role for the class. An unknown role is an **error**, not a
  silently-dropped annotation (no silent fallback).
- Roles are single-valued: one role per directive — the directive name *is* the role.
- `{#id .class}` attributes attach to a role as a separate axis (`:::signature-block{#signer}`); they
  do not name the role. The allowed attributes are `id`, `class`, and `dir` (§15), plus `cols` on
  `line-items` (§10); an unknown attribute is an **error**, not silently dropped.

The per-class role vocabularies are enumerated in §5. _TODO: nested directives; cardinality and
interaction constraints (how many of each role, which combinations a class requires or forbids)._

## 7. Structural content is native HTML

A role exists to carry meaning the HTML element does not. `sender-block` is irreplaceable — no element
says "this address belongs in the letterhead," so it must be tagged. But a heading, a list, a
blockquote, a table, a code block — these are **already semantic elements**. The construct *is* the
role, and it renders to its native element with **no `data-role`**: stamping `data-role="table"` on a
`<table>` would only restate what `<table>` already says.

````example
> Prior approaches rebuild indexes in batches, trading latency for staleness.
.
<blockquote>
<p>Prior approaches rebuild indexes in batches, trading latency for staleness.</p>
</blockquote>
````

A theme targets these by element and class — the consuming engine wraps the pivot in a document root
carrying the class, so a theme can write `article[data-class="folio"] blockquote { … }` (§2). The class
context supplies any class-specific reading (in a deck every blockquote may be styled as a pull-quote).
Where a document needs to *distinguish* one use of a construct from another — a highlighted takeaway
among ordinary paragraphs — that distinction is an **explicit** role (`:::callout` in a deck or a brief),
because it is a choice the author makes, not something the bare `<p>` carries. So there are exactly two kinds
of thing: structural content in native elements, and `data-role` for the semantics HTML lacks.

A code fence renders to a native `<pre><code class="language-…">` carrying its info string verbatim. An
engine may interpret that info string to render the block — a symbology (`qr`, `code128`, …) as a
scannable barcode, `mermaid` as a diagram — the way it renders any other downstream artifact; ChoirMark
passes the fence through unchanged.

## 8. Folio — floats, labels, and references

The **folio** class (reports, papers, books) adds long-form structure: section labels, floats,
footnotes, and a bibliography. ChoirMark emits each as a **labeled, unresolved** construct — the author
writes labels and references; *resolving* them into numbers, a table of contents, and a bibliography is
**derivation**, an engine concern downstream of the border (§2). The pivot carries the anchors; nothing
in it is a generated number.

**Section labels.** A heading takes an `{#id}` label, the anchor a cross-reference resolves against. An
id is one or more of `A–Z a–z 0–9 _ : . -` (ASCII); it must be preceded by whitespace and end the line.

````example
# Method {#sec:method}
.
<h1 id="sec:method">Method</h1>
````

**Floats.** A figure or table with a caption is a directive carrying the `{#id}` label. A `:::figure`
renders to the native `<figure>`, its caption to `<figcaption>`; a `:::table` renders to the native
`<table>`, its caption to `<caption>`. The caption is all the text in the directive besides the image or
the table; a blank line before it is optional after an image, and required after a table. The id
prefix (`fig:` / `tbl:`) carries the float kind for downstream numbering.

````example
:::figure{#fig:latency}
![Query latency before and after the tiered index](img:latency-chart)

End-to-end query latency across three workloads.
:::
.
<figure id="fig:latency"><img src="img:latency-chart" alt="Query latency before and after the tiered index"><figcaption>End-to-end query latency across three workloads.</figcaption></figure>
````

````example
:::figure{#fig:plant}
![The plant from the north](img:plant)
The plant in 2026.
:::
.
<figure id="fig:plant"><img src="img:plant" alt="The plant from the north"><figcaption>The plant in 2026.</figcaption></figure>
````

````example
:::table{#tbl:plans}
| Plan | Price |
|---|--:|
| Basic | $9 |

Monthly price by plan.
:::
.
<table id="tbl:plans"><caption>Monthly price by plan.</caption>
<thead><tr><th>Plan</th><th align="right">Price</th></tr></thead>
<tbody><tr><td>Basic</td><td align="right">$9</td></tr></tbody>
</table>
````

A `:::table` with no table in it is an error.

**Abstract and bibliography slot** are roles HTML has no element for, so they are explicit:

````example
:::refs
:::
.
<div data-role="refs" dir="auto"></div>
````

**Cross-references and citations** use the established academic `[@…]` grammar. A key with a reserved
prefix — `fig:`, `tbl:`, `sec:`, `ch:`, `eq:`, `lst:` — is a **cross-reference** (resolves to a number
and a link); a bare `[@key]` is a **citation** against the bibliography. Both cross the border as
unresolved, role-tagged anchors (empty — the engine fills the generated number and link text):

````example
As [@fig:latency] shows, the tiered index dominates the baseline [@chen2021; @kumar2022].
.
<p>As <a href="#fig:latency" data-role="cross-reference"></a> shows, the tiered index dominates the baseline <a href="#ref-chen2021" data-role="citation" data-key="chen2021"></a><a href="#ref-kumar2022" data-role="citation" data-key="kumar2022"></a>.</p>
````

**Footnotes** are GFM-native (`text[^id]` + `[^id]: …`). They are listed at the end of the document, or at
the end of their segment when the document has segments (§16).

## 9. Deck — slides

The **deck** class is a *sequence of slides*. Each slide is an explicit container — `:::slide` —
carrying two optional attributes:

- **`type`** — a theme-defined composition name (e.g. `title`, `quote`), forwarded verbatim as
  `data-slide-type`. Like a brief's `zone` (§11) it is a **loose, open** name ChoirMark does not
  interpret. It is meant to be *rare*: a theme derives the common slide compositions from the content a
  slide already carries (a slide with a `stat`, a heading-only slide), and `type` marks only a
  deliberate variation the content does not imply.
- **`title`** — the slide's title, forwarded verbatim as `data-title`. When absent, a consuming engine
  derives the title from the slide's most-prominent heading. That derivation is a consumer concern, not
  ChoirMark's: the pivot forwards only what is authored, never a computed value (cf. ledger totals §10,
  cross-reference numbers §8).

A `#` inside a slide is an ordinary heading, not the title — the title is the slide attribute above (or
the engine's derivation of it).

````example
::::slide{type=stat}
:::stat
240,000
:::
::::
.
<section data-slide-type="stat"><div data-role="stat" dir="auto">240,000</div></section>
````

A slide may name its title independently of any heading it shows:

````example
:::slide{title="Traction and revenue"}
# Traction
:::
.
<section data-title="Traction and revenue"><h1>Traction</h1></section>
````

Within a slide, content is native HTML plus the deck's HTML-less roles — `kicker`, `stat`, `callout`,
and `notes` (speaker notes; whether they render on a given projection target is an engine concern):

````example
:::slide
::stat[$4.2M ARR]
:::
.
<section><div data-role="stat" dir="auto">$4.2M ARR</div></section>
````

How a slide lays out — its zones, spacing, pacing — is the theme's (§2); the pivot carries the optional
type name, the optional title, and the role-tagged content, nothing else positional.

## 10. Ledger — itemized instruments

The **ledger** class is itemized financial — its defining trait is **arithmetic that must reconcile**.
But the arithmetic is **engine and theme judgment, not the pivot**: deriving totals, reconciling them,
rounding, currency and locale formatting, and the edition's tax rules (US sales tax vs EU VAT) are all
downstream (§2). ChoirMark emits the cells **role-tagged**; the engine reads them and runs the numbers.
Nothing in the pivot is a computed total.

Party and meta are roles like a letter's envelope: `issuer-block`, `recipient-block`, `document-meta`.
The **line-item table** — the calc spine — is a pipe table wrapped in `:::line-items`, rendering to a
native `<table>` tagged for the engine. A `:::line-items` with no table in it is an error:

````example
:::line-items
| Description | Amount |
|---|--:|
| UX audit | $1,800.00 |
:::
.
<table data-role="line-items">
<thead><tr><th>Description</th><th align="right">Amount</th></tr></thead>
<tbody><tr><td>UX audit</td><td align="right">$1,800.00</td></tr></tbody>
</table>
````

**Totals are slots.** Each — `subtotal`, `discount`, `tax`, `total` — carries an authored value
(**check** mode: the engine asserts it reconciles) or stands empty (**derive** mode: the engine
computes and fills it), exactly like the folio bibliography slot:

````example
::total[$4,101.30]
.
<div data-role="total" dir="auto">$4,101.30</div>
````

**Columns are declared, not guessed.** `:::line-items` may carry a **`cols`** attribute — a
space-separated list naming each column's role in order (e.g. `description`, `qty`, `unit-price`,
`tax-rate`, `amount`, `balance`) — forwarded verbatim as `data-cols`. The engine reads the column roles
from it rather than inferring them from header text, so the header row stays free prose in any language.
ChoirMark does not interpret `cols`; which role names exist and how they feed the calc is the engine's
(§2).

````example
:::line-items{cols="description amount"}
| Description | Amount |
|---|--:|
| UX audit | $1,800.00 |
:::
.
<table data-role="line-items" data-cols="description amount">
<thead><tr><th>Description</th><th align="right">Amount</th></tr></thead>
<tbody><tr><td>UX audit</td><td align="right">$1,800.00</td></tr></tbody>
</table>
````

The calc language itself (cells · `SUM` · `±` · `×` · `round`) and the reconcile rules are specified by
the engine downstream of this border — deliberately not fixed here.

## 11. Brief — composed single page, and the zone axis

The **brief** class is a single composed surface that must fit with no pagination. Composing it — the
grid, which content lands in which slot, fitting it all on one page — is **engine and theme judgment**
(§2), not the pivot. But a brief is the one class where the pivot carries a **second axis** beyond the
role: each block sits in a named **zone** (slot).

- **`data-role`** — *what* a block is (§6): the frozen vocabulary (§5.5).
- **`data-zone`** — *which* slot it occupies: a **loose, open** name (`masthead`, `rail`, `main`,
  `footer`, …), **not** a validated vocabulary. The theme is a zone map; it places each zone by name,
  and a block in no zone falls to the theme's default.

The zone is a **structural container** — `:::zone{name=…}` — exactly like the deck's `:::slide` (§9) and
a composed document's `:::segment` (§16), not a per-role attribute. It groups the blocks of one slot
under a single `<section data-zone>`, so the theme places that slot once however many blocks it holds.
`name` (the slot) is required; `id` and `dir` (§15) are also allowed. The blocks inside name *what* they
are; the container names *which slot*:

````example
::::zone{name=rail}
::stat[4.9 stars from 1,200 reviews]
::::
.
<section data-zone="rail"><div data-role="stat" dir="auto">4.9 stars from 1,200 reviews</div></section>
````

**Native content takes a slot too** — place it with `group`, the **generic role** for content (usually
native: a spec table, prose) that has no more specific role. It carries no semantics beyond "a content
group"; it is a role *within* a zone, never the zone itself:

````example
::::zone{name=rail}
:::group
## Specifications

- Weight: 1.8 kg
:::
::::
.
<section data-zone="rail"><div data-role="group" dir="auto"><h2>Specifications</h2><ul><li>Weight: 1.8 kg</li></ul></div></section>
````

So a brief is a set of named zones, each holding one or more role blocks — `hero`, `feature`, `price`,
or the generic `group` when no specific role fits. How those zones map to a grid and fit one page is the
engine's, downstream.

## 12. Two densities

The same syntax supports two densities:

- **Minimal** (authoring) — tag only the ambiguous blocks; let structure and patterns carry the rest.
- **Resolved** — every block carries an explicit role; the inference is *frozen* and
  author-correctable (a mis-tag is a one-line fix, `:::recipient-block` → `:::sender-block`).

Both are valid ChoirMark, but the **normative** transformation — the part this spec defines and
conformance-tests — is **resolved `.cmk` → HTML pivot**: explicit roles plus the native structure of
§7. Turning *minimal* into *resolved* by guessing roles for unmarked prose is **inference**, an engine
concern (§2), not part of the standard.

## 13. Worked example — a complaint letter (resolved)

```text
---
class: letter
type: complaint
format: us-letter
window: us-10-left
---

:::sender-block
Marcus Feld
14 Rosewood Court
Denver, CO 80205
:::

::date[June 25, 2026]

:::recipient-block
Customer Relations Department
Crestline Appliances
2200 Industrial Parkway
Columbus, OH 43215
:::

::subject[RE: Defective dishwasher — Order #CA-558129]

:::salutation
Dear Customer Relations,
:::

I am writing to formally complain about a Crestline Model 700 dishwasher...

1. It fails to drain completely, leaving standing water;
2. The upper rack derailed within the first week;
3. The control panel intermittently loses power.

:::closing
Sincerely,
:::

:::signature-block
Marcus Feld
:::

:::enclosures
Enc.: Copy of receipt; Warranty card
:::
```

Every envelope and closing block is tagged; the body — paragraphs and the numbered list alike — stays
plain, unroled markdown (§7). ChoirMark renders this deterministically to the pivot — `:::role` → `<div
data-role>` — and there it stops.

## 14. Conformance

A conforming implementation produces, for every example in this specification, output **equivalent** to
the expected HTML. Two outputs are equivalent iff they are equal after **normalization** — so an
implementation conforms regardless of its serializer's incidental formatting (only meaning is normative,
not byte-for-byte spelling).

**Normalization.** Apply these rules to both sides, then compare for string equality:

1. **Attribute order is insignificant.** Within a start tag, attributes are reordered ascending by
   name, and a void element's self-closing slash is dropped (`<br/>` ≡ `<br>`). Attribute *values* are
   significant.
2. **Whitespace adjacent to a block-level element is insignificant.** A run of ASCII whitespace
   (U+0020, U+0009, U+000A, U+000D) immediately after a block-level start/end tag, or immediately
   before one, is removed. The block-level elements are: `div`, `p`, `ul`, `ol`, `li`, `section`,
   `article`, `figure`, `figcaption`, `table`, `thead`, `tbody`, `tr`, `td`, `th`, `caption`,
   `blockquote`, `h1`–`h6`, `pre`, `hr`. Whitespace *within* text — including between inline
   elements — is **significant** and preserved.
3. **The spelling of a character reference is insignificant.** `&lt;`, `&#60;`, and `&#x3C;` are the
   same character, and so are `>` and `&gt;`. Escaped text stays distinct from markup: `&lt;b>` never
   equals `<b>`.

Leading and trailing whitespace of the whole output is trimmed.

_TODO: per-class content models (required/optional roles, cardinality, nesting); a negative /
diagnostic conformance track; required vs optional constructs; versioning of the spec and suite._

## 15. Directionality (RTL / LTR)

The pivot is **direction-correct at the block level**, so a consuming engine and theme get
bidirectional text right by construction. ChoirMark never *asserts* rtl-vs-ltr for prose — `auto`
defers to the content — and the document's **base** direction is engine metadata on the root (§2), not
emitted here.

A **role block carries `dir="auto"`**: its base direction is determined by its own content
(first-strong-character), not inherited from the page, so an English callout inside an Arabic document
reads left-to-right without the surrounding RTL leaking in.

````example
::callout[Latest figures]
.
<div data-role="callout" dir="auto">Latest figures</div>
````

**Code and preformatted content carry `dir="ltr"`** — a verbatim payload (code, identifiers, URLs) must
never mirror under an RTL base direction.

````example
```
npm install choirmark
```
.
<pre dir="ltr"><code>npm install choirmark
</code></pre>
````

**`dir`** (`ltr` | `rtl` | `auto`) joins `id` / `class` as an allowed directive attribute,
author-supplied and **forwarded**. It overrides the `auto` default on a role block, and is the way to
set direction on a `figure` or `table` (which otherwise follow the document). An invalid value is an
error, never silently dropped.

````example
::callout[Acme Corp]{dir=ltr}
.
<div data-role="callout" dir="ltr">Acme Corp</div>
````

The presentation half — bidi *isolation* (`unicode-bidi: isolate`, so a block neither leaks into nor is
corrupted by its neighbours) — is the engine/theme's, downstream of the pivot.

## 16. Composition (class-segments)

A document is a sequence of **class-segments**. The single-class document is the one-segment case (no
boundary, the front-matter `class` governs throughout, §2). When a document needs more than one class —
a cover letter, then a report, then an invoice — each is an explicit segment, and the pivot
**self-describes**: every segment renders to a `<section data-class="…">`, so the engine reads the
class set off the pivot rather than inferring it.

A segment opens with **`::::segment{.class}`**, a container directive whose `.class` is one of the five
document classes (`letter` / `folio` / `deck` / `ledger` / `brief`). The class travels on `.class`, not
the directive name, so it never collides with a role. Within a segment, role names are validated
against **that** segment's class vocabulary (§6) — a `letter` role inside a `.ledger` segment is an
error. A `.class` outside the five (or those the caller supplied, §5) is an error.

A complete document with segments declares **`class: composed`** in its front matter. `composed` is not a
sixth class: it has no roles, no theme styles it, and a segment cannot name it. It states that the
document is its segments, so content outside a segment is an error, and so is a composed document with no
segment. Link and footnote definitions may stand outside.

Because a segment **contains** role directives, its fence must use **more colons than any directive it
contains** (four colons wrapping the usual three) — the standard directive-nesting rule. A segment is a
top-level construct: `:::segment` nested inside a role or another segment is an error.

````example
::::segment{.letter}
:::salutation
Dear Acme,
:::
::::
.
<section data-class="letter"><div data-role="salutation" dir="auto">Dear Acme,</div></section>
````

A segment may carry **`edition`** and **`rate`** (alongside `id` and `dir`) — a locale/jurisdiction
selector and a default rate the engine reads off `data-edition` / `data-rate` (e.g. an invoice's tax
regime and its standard rate). Both are forwarded, not interpreted here.

````example
---
class: composed
---

::::segment{.letter}
:::salutation
Dear Acme,
:::
::::

::::segment{.ledger edition=eu-vat rate=20%}
:::total
100.00
:::
::::
.
<section data-class="letter"><div data-role="salutation" dir="auto">Dear Acme,</div></section>
<section data-class="ledger" data-edition="eu-vat" data-rate="20%"><div data-role="total" dir="auto">100.00</div></section>
````

**Footnotes belong to their segment.** Each segment numbers its notes from 1 and lists them at its own
end. Two segments may use the same label: a segment's own `[^1]: …` is used before one defined elsewhere in
the document. The ids carry the position of the segment, so none repeats.

````example
---
class: composed
---

::::segment{.letter}
The report follows.
::::

::::segment{.folio}
Interviews run in July.[^1]

[^1]: Dates to be confirmed.
::::
.
<section data-class="letter"><p>The report follows.</p></section>
<section data-class="folio"><p>Interviews run in July.<sup><a href="#user-content-2-fn-1" id="user-content-2-fnref-1" data-footnote-ref aria-describedby="user-content-2-footnote-label">1</a></sup></p>
<section data-footnotes class="footnotes"><h2 class="sr-only" id="user-content-2-footnote-label">Footnotes</h2>
<ol>
<li id="user-content-2-fn-1">
<p>Dates to be confirmed. <a href="#user-content-2-fnref-1" data-footnote-backref="" aria-label="Back to reference 1" class="data-footnote-backref">↩</a></p>
</li>
</ol>
</section></section>
````

How segments paginate (a class switch forces a page break, each segment carries its class's native page
geometry, one theme identity spans the whole class set) is the engine/theme's, downstream of the pivot.
