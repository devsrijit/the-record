import { createFileRoute } from "@tanstack/react-router";

import { textResponse } from "@/agents/response";
import { absolute } from "@/site";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        textResponse(
          `User-agent: *\nAllow: /\n\nSitemap: ${absolute("/sitemap.xml")}\n`,
          "text/plain",
        ),
    },
  },
});
