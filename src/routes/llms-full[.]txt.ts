import { createFileRoute } from "@tanstack/react-router";

import { llmsFullTxt } from "@/agents/text";
import { textResponse } from "@/agents/response";

export const Route = createFileRoute("/llms-full.txt")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        textResponse(await llmsFullTxt(new URL(request.url).origin), "text/plain"),
    },
  },
});
