import { createFileRoute } from "@tanstack/react-router";

import { entryMarkdown } from "@/agents/text";
import { textResponse } from "@/agents/response";
import { loadEntry } from "@/content/entries";

export const Route = createFileRoute("/{$slug}.md")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const doc = await loadEntry(params.slug);
        if (!doc)
          return new Response("Not found. See /llms.txt for every page.\n", { status: 404 });
        return textResponse(entryMarkdown(doc), "text/markdown");
      },
    },
  },
});
