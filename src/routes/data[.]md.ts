import { createFileRoute } from "@tanstack/react-router";

import { dataMarkdown } from "@/agents/data";
import { textResponse } from "@/agents/response";

export const Route = createFileRoute("/data.md")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        textResponse(await dataMarkdown(new URL(request.url).origin), "text/markdown"),
    },
  },
});
