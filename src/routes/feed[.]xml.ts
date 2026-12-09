import { createFileRoute } from "@tanstack/react-router";

import { feedXml } from "@/agents/feed";
import { textResponse } from "@/agents/response";

export const Route = createFileRoute("/feed.xml")({
  server: { handlers: { GET: () => textResponse(feedXml(), "application/atom+xml") } },
});
