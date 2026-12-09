import { entries } from "@/content/entries";
import type { EntryMeta } from "@/content/schema";
import { SITE, absolute } from "@/site";

const escapeXml = (text: string): string =>
  text.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&apos;";
    }
  });

/** Atom uses RFC 3339 timestamps; the source metadata records calendar dates. */
export function feedXml(items: readonly EntryMeta[] = entries): string {
  const updated = items.reduce(
    (latest, entry) => (entry.updated > latest ? entry.updated : latest),
    "",
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${escapeXml(absolute("/"))}</id>
  <title>${escapeXml(SITE.name)}</title>
  <link rel="alternate" href="${escapeXml(absolute("/"))}" />
  <link rel="self" type="application/atom+xml" href="${escapeXml(absolute("/feed.xml"))}" />
  <updated>${updated}T00:00:00Z</updated>
  <author><name>${escapeXml(SITE.author.name)}</name></author>
${items
  .map(
    (entry) => `  <entry>
    <id>${escapeXml(absolute(`/${entry.slug}`))}</id>
    <title>${escapeXml(entry.title)}</title>
    <link rel="alternate" href="${escapeXml(absolute(`/${entry.slug}`))}" />
    <summary type="text">${escapeXml(entry.dek)}</summary>
    <updated>${entry.updated}T00:00:00Z</updated>
  </entry>`,
  )
  .join("\n")}
</feed>
`;
}
