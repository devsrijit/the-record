import { createFileRoute, notFound } from "@tanstack/react-router";

import { EntryPage } from "@/entry/EntryPage";
import { JsonLd } from "@/components/JsonLd";
import { loadEntry } from "@/content/entries";
import { SITE, absolute, previewImage } from "@/site";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params }) => {
    const doc = await loadEntry(params.slug);
    if (!doc) throw notFound();
    return doc;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { meta } = loaderData;
    const url = absolute(`/${meta.slug}`);
    return {
      meta: [
        { title: `${meta.title} · ${SITE.name}` },
        { name: "description", content: meta.summary },
        { property: "og:type", content: "article" },
        { property: "og:title", content: meta.title },
        { property: "og:description", content: meta.summary },
        { property: "og:url", content: url },
        ...previewImage(meta.slug, meta.title),
        { property: "article:published_time", content: meta.published },
        { property: "article:modified_time", content: meta.updated },
      ],
      links: [
        { rel: "canonical", href: url },
        {
          rel: "alternate",
          type: "text/markdown",
          href: `/${meta.slug}.md`,
          title: "This page as Markdown",
        },
      ],
    };
  },
  component: Entry,
});

function Entry() {
  const doc = Route.useLoaderData();
  const { meta } = doc;
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: meta.title,
          description: meta.summary,
          url: absolute(`/${meta.slug}`),
          datePublished: meta.published,
          dateModified: meta.updated,
          author: { "@type": "Person", name: SITE.author.name, url: SITE.author.url },
          about: [
            { "@type": "Thing", name: meta.model },
            { "@type": "SoftwareSourceCode", name: "Halo", codeRepository: SITE.halo.url },
          ],
          isPartOf: { "@type": "CollectionPage", name: SITE.title, url: absolute("/") },
          encoding: {
            "@type": "MediaObject",
            encodingFormat: "text/markdown",
            contentUrl: absolute(`/${meta.slug}.md`),
          },
        }}
      />
      <EntryPage doc={doc} />
    </>
  );
}
