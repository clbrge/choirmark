# ChoirMark — Authoring Guide

> Companion to [`spec.md`](spec.md) (the normative spec + conformance suite). This guide is *practical, not
> normative*: how to pick a class, how to represent common content, and the conventions the spec
> implies. Where this guide and the spec disagree, the spec wins.

The one idea behind all of it: **ChoirMark tags what content *is*; a theme and engine decide how it
*looks* and what it *computes*.** A role exists only for meaning a native HTML/Markdown construct can't
already carry. Most content is not a role.

---

## 1. Why ChoirMark

**The problem.** Most documents — a letter, an invoice, a pitch deck, a one-pager — are written in tools
that fuse three different things into one artifact: *what the content is*, *how it looks*, and *what it
computes* (a total, a figure number, a layout). Re-brand and you redo the document. Generate it from
data and you bake a template per look. Hand it to a machine and it has no reliable way to know that
*this* line is the total and *that* block is the sender.

Markdown solved this for prose on the web: separate light, readable structure (headings, lists) from
presentation (CSS). But Markdown knows nothing about *documents* — to it, a date, a price, and a
paragraph are all just text. It has no document classes and no semantic roles.

**The gap.** Across the landscape the hole is specific:

- **Markdown / CommonMark** — readable and writable, but content-structure only: no document semantics,
  no classes. A sender is just a paragraph.
- **LaTeX, Typst** — have document classes and semantic commands, but they are *layout programming
  languages*: content is coupled to a Turing-complete rendering engine, hard to retarget or theme
  arbitrarily, and impossible to *guarantee*.
- **DocBook** — a closed semantic vocabulary, but one heavyweight XML schema tied to its toolchain.
- **Pandoc Markdown** — contributes the div/span/attribute syntax ChoirMark borrows, but its classes
  are *open and arbitrary*: a converter, not a format with a frozen interface or a guarantee.
- **Word, InDesign, Google Docs** — WYSIWYG: content and presentation fully fused, with no clean data
  interface underneath.

Nobody offers the simple thing: **a lightweight, Markdown-family format that fixes a small, *closed* set
of document roles per class and stops at a clean, theme-agnostic border** — so the same content can be
themed, retargeted, regenerated, or machine-produced *deterministically*.

**The idea: CommonMark, but for documents.** ChoirMark is CommonMark plus a fixed, named profile that
assigns **roles** to content — and it *stops at a role-tagged HTML pivot* (spec §2), the way CommonMark
stops at HTML and says nothing about CSS. That pivot is the border. It separates a document into
**three** concerns, not two:

- **What it is** — the role-tagged content. *ChoirMark's job, and only this.*
- **How it looks** — the theme. A theme may only *style existing roles*; it can never invent one.
- **What it computes or where it lands** — inference, numbering, arithmetic, layout, the quality gate,
  the PDF. *The engine's job, downstream of the border.*

The roles are a **frozen, closed interface** (spec §5): per class, a fixed vocabulary. That constraint
is the whole point. Because the set is closed and the transform deterministic, any theme is
interchangeable, any engine can consume the pivot, and the output can be *guaranteed* — none of which a
Turing-complete layout language or an open attribute soup can promise. ChoirMark is deliberately **not**
a programming language: it is a small *declarative* DSL — a constrained profile of an existing standard —
and the constraint is the feature.

**Why now.** Increasingly the producer of a document is a *model*, not a person — and whether the author
is human or machine, you want a format it can emit *reliably* (tag the sender, the total, the hero) that
a deterministic pipeline turns into guaranteed-on-brand, correct output. Loose Markdown from a generator
is unpredictable; a closed role vocabulary plus a deterministic border is not. That is the gap ChoirMark
fills: the **semantic layer for documents** that are themed, retargeted, and increasingly
machine-generated — readable like Markdown, frozen like an interface, bounded by a border anyone can
build on.

**A format a machine can emit reliably.** When the producer is an *agent* rather than a person, the
border is what makes it dependable. The agent does only the part it is good at — naming what each block
*is*, drawn from a small closed set — and never touches layout, fit, or pixels, which a model produces
unreliably. A closed, per-class vocabulary is a generation *target* a model hits consistently, the way a
constrained schema makes any tool's output predictable; free-form layout is not. And because the format
is forgiving on the way in — a mis-tag is a one-line correction, not a corrupt document — an imperfect
emitter is tolerated by construction. So a document becomes a capability an agent can call: emit the
roles, hand them across the border, let a deterministic pipeline render. ChoirMark is as much an
*agent's* document format as a person's.

---

## 2. Choosing a class

There are five classes, chosen by a document's **structural shape**, not its name:

| class | shape |
|---|---|
| **letter** | short flowing correspondence |
| **folio** | long-form paginated reading — hierarchy, floats, references |
| **deck** | a sequence of fixed spatial surfaces (slides) |
| **ledger** | itemized financial instruments — arithmetic that must reconcile |
| **brief** | one composed surface that must fit, with no pagination |

Real documents map on by shape:

| document | class |
|---|---|
| letter, cover letter, complaint, notice, memo, reference letter | **letter** |
| report, white paper, research paper, thesis, manual, book | **folio** |
| catalog, booklet, newsletter, directory, program, contract (numbered clauses) | **folio** *(a variant — paginated reading)* |
| slide deck, pitch deck, keynote, lecture slides | **deck** |
| invoice, quote, statement, receipt, credit note, payslip, expense report | **ledger** |
| product one-pager, sell-sheet, fact-sheet, case-study, menu, flyer, poster | **brief** |
| business card, badge, ticket, certificate, label, invitation | **brief** *(small format; mass-produced via the engine's variable-data merge, not a class)* |

**When it's ambiguous, ask:**

- Does it **flow** as one stream and paginate mechanically? → *letter* (short) or *folio* (long).
- Is it a **sequence** of fixed surfaces, shown one at a time? → *deck*.
- Does it have **repeating line items whose totals must add up**? → *ledger*.
- Is it **one composed page that must fit** with no page 2? → *brief*.

**Boundary traps:**

- *If it spills to a second page, it's a folio, not a brief.* A brief is one surface.
- *A letter about money (a payment demand) is a letter, not a ledger.* A ledger **is** the instrument — its numbers are structured and reconcile.
- *A "one-slide deck" on paper is a brief.* Deck = projected, fixed aspect ratio; brief = paper, document typography.

**Not a ChoirMark class (out of scope):**

- **Fillable forms / interactive PDFs** — input fields are a different (interactive) primitive.
- **Sheet music, dense math/chemistry notation** — a different rendering domain.
- **Web pages** — ChoirMark is for documents, not pages.

### Composing more than one class

A document can change class partway through — a cover **letter**, then a **folio** report, then a
**ledger** invoice, in one file. Each part is a **segment**, opened by a `:::segment` directive whose
`.class` names the segment's class. The front matter declares `class: composed`:

```
---
class: composed
---

::::segment{.letter}
… letter content …
::::

::::segment{.folio}
… report content …
::::
```

Three things to get right:

- **The segment fence needs more colons than the roles inside it.** A segment contains role directives
  (`:::salutation`, `:::line-items`), so it must out-nest them — four colons (`::::segment`) wrapping the
  usual three. This is the standard rule for nesting fenced directives.
- **`.class` is one of the five classes,** and each segment's roles are checked against *that* class's
  vocabulary — a `letter` role inside a `.ledger` segment is an error.
- **Everything goes in a segment.** In a composed document, content outside one is an error.
- **Footnotes stay with their segment.** They are numbered from 1 and listed at its end, so each segment
  can have its own `[^1]`.

A segment may also carry an **`edition`** and a **`rate`** (`::::segment{.ledger edition=eu-vat
rate=20%}`) — a locale/jurisdiction selector and a default rate the engine reads; ChoirMark forwards both
untouched.

**One class? Don't reach for `segment`.** A single-class document needs no segment directive — declare
`class` in front matter and write the content directly. Use segments only when the classes genuinely
differ; if the parts would be sent or filed separately, separate documents are often clearer than one
composed file. See spec §16.

---

## 3. Representing common shapes

Before reaching for a role, check whether a **native Markdown construct** or a **fenced convention**
already carries it. A role is only for semantics no element expresses.

| you want | write | becomes | **not** |
|---|---|---|---|
| a bulleted / numbered list | `- a` · `1. a` | `<ul>` / `<ol>` | a `list` role |
| a checklist | `- [ ] a` · `- [x] b` | `<ul>` with checkboxes | a role |
| struck-out text | `~~a~~` | `<del>` | a role |
| a data or spec table | a pipe table | `<table>` | a role |
| key-value metadata | a 2-column pipe table | `<table>` | a role |
| a quotation | `> …` | `<blockquote>` | a `quote` role |
| source code | a ` ```lang ` fence | `<pre><code class="language-lang">` | a role |
| **a QR code / barcode** | a ` ```qr ` / ` ```code128 ` fence, payload inside | native code block; the **engine** renders the symbol | a `barcode` role |
| a diagram (flowchart, etc.) | a ` ```mermaid ` fence | native code block; the engine renders it | a role |
| a figure with a caption | `:::figure{#fig:x}` | `<figure><figcaption>` | a bare `![](…)` when you need a caption or a cross-reference target |
| a table with a caption | `:::table{#tbl:x}` | `<table><caption>` | a bare pipe table when you need a caption or a cross-reference target |
| a highlighted takeaway (deck, brief) | `:::callout` | `<div data-role="callout">` | a blockquote (that's a *quotation*, not a highlight) |

**The rule:** content with a native home stays native; a **verbatim payload** (a QR string, code) goes
in a fence whose info-string names its kind; a **role** is only for meaning HTML lacks (a date, an
abstract, a price, a hero, a contact block).

Cross-references and citations are the academic `[@…]` grammar (`[@fig:x]`, `[@sec:x]`, `[@key]`), not
roles — see spec §8. They cross the border *unresolved*; the engine fills the numbers.

---

## 4. Do / Don't

**Do**

- Declare `class` in front matter; let it fix the role vocabulary.
- Reach for native Markdown first — lists, tables, quotes, code, headings, images.
- Use a role only when no element or fence carries the meaning.
- Keep verbatim payloads (QR strings, IDs, code) in a code fence.
- Use a loose `type` for design variants, and — in a brief — group blocks under a loose `:::zone{name=…}` for placement. Neither name is validated.

**Don't**

- Don't invent a role for something native already does (a list, a quote, a code block, a table). It just adds a redundant tag.
- Don't push layout or placement into roles. *Where* a block sits is the theme's job (and, in a brief, the loose `:::zone`).
- Don't author totals and expect them computed or checked — the engine does the arithmetic; ChoirMark only tags the cells.
- Don't use raw HTML — it is rendered as literal text, never passed through (spec §4).
- Don't add a role casually. A new role is a **spec change**: first try native (§3), then apply the test — *does it carry meaning the element lacks?*
- Don't wrap a single-class document in a `:::segment` — segments are only for genuinely switching class mid-document (§2).

---

## 5. FAQ

**How do I add a QR code or barcode?**
A code fence — ` ```qr ` (or ` ```code128 `, `datamatrix`, …) with the payload inside. ChoirMark passes
it through verbatim; the engine renders the symbol. It is *not* a role (§3).

**How do I put a letter, a report, and an invoice in one document?**
Make each part a `::::segment{.class}` (a four-colon fence — see §2, *Composing more than one class*).
Each segment uses its own class's roles; the engine renders each in its class's page model and binds
them into one file. If the parts are really independent, separate documents are often simpler.

**Where do "Figure 2", section numbers, and the bibliography come from?**
The engine, downstream. ChoirMark emits *labeled, unresolved* anchors (`[@fig:x]` → an empty `<a>`);
nothing in the pivot is a generated number (spec §8).

**Letter vs brief vs folio?**
Flow (letter) · one composed page that must fit (brief) · long paginated reading (folio).

**Can I add a new role?**
It's a spec change. First check whether a native construct does it (§3), then whether it carries meaning
the element lacks. If not, it isn't a role.

**Does ChoirMark lay out the page, paginate, or make the PDF?**
No. ChoirMark stops at the role-tagged HTML pivot (spec §2). Theme, layout, gate, and PDF are the
engine's.

**Why is there no `body-paragraph` or `list` role?**
Because `<p>` and `<ul>` already say everything; a role would add nothing. Body text and lists are plain
Markdown.

**Résumé? Flyer?**
A brief — one composed surface — at whatever format and density you need.
