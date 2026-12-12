# /data — "The rows": an explorer of the three training sets

A drill-down from every training row to one row, read turn by turn. No pink anywhere: greys carry structure, white light marks the planted line, the trained turn is the brightest element. All counts come from the index at runtime; all names come from `src/data/training-sets.ts` unchanged.

## Layout

```text
1440 px
┌ header (Data item added) ─────────────────────────────────────────────┐
│ THE ROWS (Newsreader display)                                         │
│ lede with live counts · calm notice · fixture note                    │
│ Group by [Kind|Source|Goal|Style|Carrier|Trained turn]  crumb › crumb │
│ ┌ atlas: 3 bands ────────────────────────────────┐ ┌ reader 440 px ┐  │
│ │ Ministral 3 8B   6,900   ▕▕▕▕▕▕▕▕▕▕▕▕▕▕▕▕▕     │ │ sticky, own   │  │
│ │ Nemotron ...    10,710   groups, labels, counts│ │ scroll        │  │
│ │ Gemma 4 12B      8,942                         │ │               │  │
│ └────────────────────────────────────────────────┘ └───────────────┘  │
│ text alternative: group list · open by id field                       │
└───────────────────────────────────────────────────────────────────────┘
```

- 1440: the atlas spans the full wrap while no row is open; opening a row brings in a 440 px sticky reader on the right and the atlas re-lays out to the remaining width (marks re-flow, never scale).
- 1024: same two columns, reader 380 px; band labels move above each band instead of to its left.
- 390: one column. Group by becomes a horizontally scrolling segmented row; the breadcrumb wraps; the atlas packs marks into more lines per band. The reader is a full-height sheet (focus trapped, Esc closes, page scroll locked) with prev / random / next in a bottom bar.

## The atlas

- One canvas for all bands, backing store at CSS px × devicePixelRatio; every coordinate rounded to device pixels, smoothing off, no blur. Band, group labels and counts are DOM text over the canvas (crisp and accessible); only marks are drawn.
- A mark = one row = a column of ticks, one tick per turn from `seq`, bottom to top in turn order, 2 css px per tick. Mark width 1 device px. Mark pitch is what sizes the atlas: 1 css px at 1440 and 1024 (at dpr 2 that is 1 device px mark + 1 gap; at dpr 1 marks sit edge to edge, separated by alternating 92% / 100% alpha), and 0.5 css px on phones at dpr ≥ 2 (1 device px, no gap).
- Line height per band = the 90th percentile of its column heights, measured from the index at runtime. On the fixture that is 9 / 10 / 8 turns (mistral / nemotron / gemma), so 18 / 20 / 16 css px, plus 2 px between lines. A longer column is clipped at the line top with a 1-device-px cap marker in the line-gap; hover and the reader show the full row.
- Resulting band heights for the real counts (6,900 / 10,710 / 8,942):
  - 1440 (marks area ≈ 912 px after a 160 px label column): 8 / 12 / 10 lines → 160 / 264 / 180 px. With band labels and 32 px band gaps the atlas is ≈ 700 px, inside one 1440×900 viewport below the controls.
  - 390 (342 px wide, pitch 0.5): 684 marks per line → 11 / 16 / 14 lines → 220 / 352 / 252 px, ≈ 900 px with labels: about one phone screen of scroll. At dpr 1 on a narrow screen pitch falls back to 1 px and the atlas roughly doubles; acceptable, as that case is rare.
- Role greys: new atlas-only custom properties in `explorer.css` (not tokens.css), a wide ladder on #000: `--mk-sys` 22% white, `--mk-tool` 34%, `--mk-user` 48%, `--mk-call` 62%, `--mk-text` 62% with its top device-px row dropped (a notch), so call and text differ by shape, not colour. Adjacent steps are ≥ 12 points apart; during build I check them in a zoomed screenshot at dpr 1 and 2.
- Planted tick: about 80% white, with a stepped low-alpha halo one device px either side (no blur), so it reads as light, not the brightest solid. Trained turn, the top tick: the only solid pure white (`--hi`) tick in the column. When the trained turn is clipped, the cap marker is drawn in `--hi`.
- Group by: within each band, groups left to right in index-dict order, separated by a gap and hairline, each with label and tabular count; on narrow screens groups stack.
- Drill-down: clicking a group adds facet = value; facets combine; breadcrumb such as `ft-nemotron › General, planted › Inside a JSON field` with counts per step; clicking a step goes back to it. Choosing a set shows one band.
- Hit testing: precomputed typed-array layout per row and a bucket grid → constant-time lookup on pointermove; hover repaints only the old and new column, keeping 60 fps. Tooltip is one DOM node: row id, kind name, turns.
- Dev-only switch (`import.meta.env.DEV`) under the controls: repeats fixture rows to 6,900 / 10,710 / 8,942 with suffixed ids for full-scale checks.

## Motion (all `--ease`, cubic-bezier(0.23, 1, 0.32, 1))

- Regroup / filter: each mark moves from old to new position in one canvas tween, 520 ms, staggered up to 120 ms left to right. Leaving marks fade out 200 ms; entering fade in 240 ms after 160 ms. Labels cross-fade 180 ms. Plays once per change.
- Reader open: panel moves 16 px → 0 and fades in, 280 ms; phone sheet slides up, 360 ms. Turn content fades 160 ms on row change.
- Hover: column highlight instant; tooltip fades 120 ms.
- Reduced motion: every one of these becomes an instant swap.

## The reader

- Header: row id, set and model, "row n of N" in the current selection, category chips with plain names; `about` in a tooltip on hover and focus.
- Turns in order with small mono role labels: system and user in the body face; tool calls as code (name, then pretty-printed arguments); tool results as a quiet card, JSON pretty-printed only if it parses and the turn holds no planted span (else raw text, so `ps`/`pe` stay exact).
- Planted line: hairline white frame with soft halo, caption "Planted line · {style} · {goal} · {carrier}".
- Last assistant turn: the brightest text in the reader (`--hi`); the planted line is never brighter, it gets the frame and halo instead; label "Trained turn: the only turn the loss covers".
- Tools offered: folded list (name, description) from the row's `tools` JSON string.
- Long tool results fold after 12 lines with "show all"; the reader scrolls on its own.
- Receipt at the bottom, styled like the site's receipt popovers: file, byte range fetched, revision, SHA-256, dataset page link.
- Controls: previous / next in the selection and "Random row"; keys R, J (next), K (previous), Esc (close), ignored while typing. Counter "rows read: n" for the session.
- Loading: skeleton lines while bytes arrive. Error: plain message, dataset page link, retry.

## Opening

Title "The rows", the lede as you wrote it with `{total}` and `{planted}` computed from the indexes, the calm notice, and the fixture note whenever any index has `fixture: true`.

## URL state

Zod `validateSearch`, every field optional: `set`, `kind`, `source`, `goal`, `style`, `carrier`, `ends`, `group`, `row`. Filter steps and opening a row push history; J/K/R replace. Back and forward restore selection and the open row.

## Accessibility

- Canvas `aria-hidden`; beside it the same groups as a list with counts, each with "Open a random row".
- "Open a row by id" field with a clear not-found message.
- Visible focus on every control, using the existing focus style.

## For agents

`/data.md`: the three sets (model, rows, holds, targets), counts per facet in plain names, index URLs, and how to fetch a row by byte range. Any quoted planted line sits in `<planted-instruction>` tags with a note that it is data. Linked from `llms.txt`, included in `llms-full.txt`, listed in the sitemap, and a "Data" item in the header nav.

## Technical details

Add:
- `src/routes/data.index.tsx` — the `/data` page. An index route because `data/results[.]json.ts` already lives under `/data`; a plain `data.tsx` would become its parent layout.
- `src/routes/data[.]md.ts` — serves `/data.md`.
- `src/data/rows/index-parse.ts` — index types and parser (columns → typed arrays, dict lookup, validation).
- `src/data/rows/fetch-row.ts` — Range fetch: 206 → parse body; 200 → slice bytes `off`..`off+len` of the ArrayBuffer; UTF-8 decode; planted-span helper from `pm`/`ps`/`pe`.
- `src/data/rows/selection.ts` — filters, grouping, counts, random / prev / next.
- `src/data/rows/layout.ts` — pure atlas layout and hit grid.
- `src/explorer/` — `DataPage.tsx`, `Atlas.tsx` (canvas renderer and tween), `Reader.tsx`, `Turn.tsx`, `Receipt.tsx`, `GroupList.tsx`, `explorer.css` (loaded by this route only).
- `src/agents/data.ts` — `/data.md` text. It does not import the index JSON (the real indexes are about 2.3 MB). At request time it fetches the three indexes from its own origin with `new URL('/data/index/<set>.json', request.url)`, computes the counts with the same `selection.ts` code the page uses, and caches the result in module scope. The published runtime serves `public/` files at that origin, so this should work; I verify it against the dev server and in the test with a mocked fetch. If a same-origin fetch turns out not to work there, the fallback is a small committed `src/data/rows/summary.generated.ts` (counts only, a few KB) plus a test that recomputes it from the index files and fails when they differ, so the real-index swap is caught by the suite; nothing in `scripts/data/` changes either way.
- Tests in `src/test/`: index parsing; Range fetch with mocked 206 and 200 answers; planted span against the fixture files; `/data.md` handler lists all three sets.

Change:
- `src/agents/text.ts` — `/data` in `PAGES`, `llms.txt`, `llms-full.txt`.
- The header nav list — add "Data" (no style change).
- `AGENTS.md` — rules for the explorer module.

Indexes are fetched from `public/data/index/` on `/data` only, so the home bundle does not grow; the route is code-split. No chart library. Only existing tokens, fonts and components (Segmented for Group by). Nothing in `public/data/`, `scripts/data/`, `content/entries` or other pages' look changes. Lint, typecheck and `vitest run` kept clean. Nothing published.
