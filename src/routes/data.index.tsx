import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DataPage } from "@/explorer/DataPage";
import explorerCss from "@/explorer/explorer.css?url";
import { SITE, absolute } from "@/site";

const TITLE = "What the models learned from";
const DESCRIPTION =
  "The 26,552 example conversations three AI models learned from, to ignore instructions hidden in tool results. Read one, see what is inside, browse them all.";

export const Route = createFileRoute("/data/")({
  validateSearch: z.object({
    set: z.string().optional(),
    hidden: z.string().optional(),
    kind: z.string().optional(),
    goal: z.string().optional(),
    style: z.string().optional(),
    carrier: z.string().optional(),
    row: z.string().optional(),
    copy: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: `${TITLE} · ${SITE.name}` },
      { name: "description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: absolute("/data") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: explorerCss },
      { rel: "canonical", href: absolute("/data") },
      { rel: "alternate", type: "text/markdown", href: "/data.md", title: "This page as Markdown" },
    ],
  }),
  component: DataPage,
});
