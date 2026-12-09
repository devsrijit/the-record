import { createFileRoute } from "@tanstack/react-router";

import { overviewMarkdown } from "@/agents/text";
import { textResponse } from "@/agents/response";

export const Route = createFileRoute("/index.md")({
  server: { handlers: { GET: () => textResponse(overviewMarkdown(), "text/markdown") } },
});
