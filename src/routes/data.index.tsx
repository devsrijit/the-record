import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { DataPage } from "@/explorer/DataPage";
import explorerCss from "@/explorer/explorer.css?url";
import { SITE, absolute } from "@/site";

const TITLE = "The rows";
const DESCRIPTION =
  "Every row the three fine-tuned models trained on, drawn as one atlas: group, filter and read any training row turn by turn.";

export const Route = createFileRoute("/data/")({
  validateSearch: z.object({
    set: z.string().optional(),
    kind: z.string().optional(),
    source: z.string().optional(),
    goal: z.string().optional(),
    style: z.string().optional(),
    carrier: z.string().optional(),
    ends: z.string().optional(),
    group: z.string().optional(),
    row: z.string().optional(),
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
