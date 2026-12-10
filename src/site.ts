/** Site-wide facts. `url` is the published address; links in agent files are absolute. */
export const SITE = {
  name: "The Record",
  title: "Teaching small agents to ignore the instructions hidden in their tools",
  description:
    "Three open models trained to stop obeying hidden instructions in their tool results, and Halo's data prep made 7 to 9 times faster. Every number with its conditions.",
  url: (import.meta.env["VITE_SITE_URL"] as string | undefined) ?? "https://the-record.lovable.app",
  author: {
    name: "Srijit Ghosh",
    url: "https://srijit.me",
    github: "https://github.com/devsrijit",
  },
  competition: {
    name: "Halo Competition",
    organizer: "White Circle",
    url: "https://whitecircle.com/halo/competition",
  },
  halo: { version: "1.3.0", url: "https://github.com/whitecircle/halo" },
} as const;

export const absolute = (path: string): string => new URL(path, SITE.url).toString();

/**
 * Open Graph and Twitter preview tags for a 1200 x 630 card in public/og/. The cards are
 * screenshots of the page's own header (the home hero, or an entry's title and headline).
 */
export const previewImage = (name: string, alt: string) => [
  { property: "og:image", content: absolute(`/og/${name}.png`) },
  { property: "og:image:width", content: "1200" },
  { property: "og:image:height", content: "630" },
  { property: "og:image:alt", content: alt },
  { name: "twitter:image:alt", content: alt },
];
