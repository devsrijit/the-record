# Replace /data with “Spot the hidden instruction”

- Build one centred game card: folded person message, tappable tool-answer pieces, quiet wrong-answer states, optional reveal, animated correct reveal, learned answer, next-example controls, and an in-place full-conversation disclosure.
- Add pure, tested segmentation for JSON leaf values and plain text, including UTF-16 hidden-instruction spans, escaped JSON strings, and spans crossing pieces.
- Select featured examples first, then random candidates from the narrowed index pool; skip fetched examples that are not playable. Track found and shown counts for the session.
- Remove the old example, charts, browse, reader, filters, and their unused styles, helpers, and tests. Keep the byte-range loader, index parser, Markdown renderer, and `Turn` for the full conversation.
- Keep `/data.md` as the complete agent view with counts, one marked example, dataset links, and byte-range instructions; update `/data` metadata and simplify its header.
- Add focused game and segmentation tests, run the full suite and formatting checks, then exercise mouse and keyboard play at 1440 and 390 with the fixture, including reduced motion. Do not publish.
