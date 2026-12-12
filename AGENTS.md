<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

- Keep Atom serialization in `src/agents/feed.ts` and use existing entry metadata, so the feed and writeups cannot drift apart.
- Keep content integrity tests in `src/test/` and exercise the XML route handlers, so missing entries in the actual responses fail the suite.
- The `/data` game reads `public/data/index/<set>.json` at runtime and fetches one candidate at a time by HTTP Range; keep parsing, example picking, counts, playability and segmentation pure in `src/data/rows/`, so the real indexes can replace the fixture without code changes.
- `/data.md` fetches the indexes from its own origin at request time and never imports them, so megabytes of index JSON stay out of the server bundle.
- The `/data` page uses no pink (`--atk`): no learned answer there follows a hidden instruction; white light marks the found instruction.
- `/data` fetches and caches one example at a time through `src/explorer/row-cache.ts`, skipping unplayable candidates before they appear, so the page never fetches thousands of rows up front.

- Keep measured game disclosures in `src/explorer/Foldable.tsx`, using rendered text-line bounds and interruptible height transitions, so rich text never folds through glyphs.
- Keep person links HTTP(S)-only in the safe React renderer; never render training text as HTML or change raw hidden-instruction offsets.

- Load fontsource CSS once through explicit relative package imports in `src/styles/app.css`; page styles inherit the site font tokens, so linked CSS resolves correctly in preview and production.
- Game keys use one 22ch inline column or stack above their value; never break a key segment mid-word, so long structured paths remain readable.
