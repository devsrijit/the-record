import { createFileRoute } from "@tanstack/react-router";

import { llmsTxt } from "@/agents/text";
import { textResponse } from "@/agents/response";

export const Route = createFileRoute("/llms.txt")({
  server: { handlers: { GET: () => textResponse(llmsTxt(), "text/plain") } },
});
