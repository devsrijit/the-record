import { createFileRoute } from "@tanstack/react-router";

import { PAGES } from "@/agents/text";
import { textResponse } from "@/agents/response";
import { absolute } from "@/site";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: () =>
        textResponse(
          `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map((p) => `  <url><loc>${absolute(p.path)}</loc><lastmod>${p.updated}</lastmod></url>`).join("\n")}
</urlset>
`,
          "application/xml",
        ),
    },
  },
});
