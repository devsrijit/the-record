import { createFileRoute } from "@tanstack/react-router";

import { DataPage } from "@/explorer/DataPage";
import explorerCss from "@/explorer/explorer.css?url";
import { SITE, absolute } from "@/site";

const TITLE = "Spot the hidden instruction";
const DESCRIPTION =
  "A small game with real training examples: find the instruction hidden in a tool's answer, then see how the model learned to ignore it.";

export const Route = createFileRoute("/data/")({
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
