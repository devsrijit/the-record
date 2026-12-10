import { createFileRoute } from "@tanstack/react-router";

import { JsonLd } from "@/components/JsonLd";
import { entries } from "@/content/entries";
import { HomePage } from "@/home/HomePage";
import { SITE, absolute, previewImage } from "@/site";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: `${SITE.name} · ${SITE.title}` },
      { name: "description", content: SITE.description },
      { property: "og:type", content: "website" },
      { property: "og:title", content: SITE.title },
      { property: "og:description", content: SITE.description },
      { property: "og:url", content: absolute("/") },
      ...previewImage("home", `${SITE.name}: ${SITE.title}`),
    ],
    links: [
      { rel: "canonical", href: absolute("/") },
      {
        rel: "alternate",
        type: "text/markdown",
        href: "/index.md",
        title: "This page as Markdown",
      },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: SITE.title,
          description: SITE.description,
          url: absolute("/"),
          author: { "@type": "Person", name: SITE.author.name, url: SITE.author.url },
          hasPart: entries.map((e) => ({
            "@type": "TechArticle",
            headline: e.title,
            url: absolute(`/${e.slug}`),
            description: e.summary,
          })),
        }}
      />
      <HomePage />
    </>
  );
}
