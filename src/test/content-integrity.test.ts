import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import { describe, expect, it } from "vitest";

import { feedXml } from "@/agents/feed";
import { llmsTxt } from "@/agents/text";
import { entries } from "@/content/entries";
import { FIGURES } from "@/figures/registry";
import { Route as FeedRoute } from "@/routes/feed[.]xml";
import { Route as SitemapRoute } from "@/routes/sitemap[.]xml";
import { absolute } from "@/site";

const directory = path.resolve("content/entries");
const files = (await readdir(directory)).filter((file) => file.endsWith(".md")).sort();
const slugs = files.map((file) => file.slice(0, -3));
const atomNamespace = "http://www.w3.org/2005/Atom";

function parseXml(source: string): Document {
  const document = new DOMParser().parseFromString(source, "application/xml");
  expect(document.querySelector("parsererror")).toBeNull();
  return document;
}

// Exercise the response-producing handlers without starting an HTTP server.
async function getResponse(route: typeof FeedRoute | typeof SitemapRoute): Promise<Response> {
  const handlers = route.options.server?.handlers;
  if (!handlers || typeof handlers !== "object" || typeof handlers.GET !== "function") {
    throw new Error("Expected a GET handler.");
  }
  const response: unknown = await Reflect.apply(handlers.GET, undefined, [{}]);
  if (!(response instanceof Response)) throw new Error("Expected a Response.");
  expect(response.status).toBe(200);
  return response;
}

describe("content integrity", () => {
  it("includes all eight source files in entry metadata", () => {
    expect(slugs).toHaveLength(8);
    expect(entries.map((entry) => entry.slug).sort()).toEqual(slugs);
  });

  it.each(files)("%s: internal links point to home or an existing entry", async (file) => {
    const source = await readFile(path.join(directory, file), "utf8");
    const tree = unified().use(remarkParse).use(remarkGfm).use(remarkDirective).parse(source);
    visit(tree, "link", (link) => {
      if (!link.url.startsWith("/")) return;
      const pathname = link.url.split(/[?#]/)[0];
      expect(["/", ...slugs.map((slug) => `/${slug}`)], `${file}: ${link.url}`).toContain(pathname);
    });
  });

  it.each(files)("%s: figure directives name renderable figures", async (file) => {
    const source = await readFile(path.join(directory, file), "utf8");
    const tree = unified().use(remarkParse).use(remarkDirective).parse(source);
    visit(tree, "containerDirective", (directive) => {
      if (directive.name !== "figure") return;
      const name = directive.attributes?.["name"];
      expect(name, `${file}: missing figure name`).toBeTruthy();
      expect(name && Object.hasOwn(FIGURES, name), `${file}: ${name}`).toBe(true);
      expect(name && typeof FIGURES[name], `${file}: ${name}`).toBe("function");
    });
  });

  it("/sitemap.xml lists all eight entries", async () => {
    const response = await getResponse(SitemapRoute);
    const document = parseXml(await response.text());
    const links = Array.from(document.querySelectorAll("loc"), (node) => node.textContent);
    expect(links).toHaveLength(10);
    expect(links).toContain(absolute("/data"));
    expect(links).toContain(absolute("/"));
    for (const slug of slugs) expect(links).toContain(absolute(`/${slug}`));
  });

  it("/feed.xml is Atom 1.0 and lists all eight entries with their metadata", async () => {
    const response = await getResponse(FeedRoute);
    expect(response.headers.get("content-type")).toBe("application/atom+xml; charset=utf-8");
    const document = parseXml(await response.text());
    expect(document.documentElement.localName).toBe("feed");
    expect(document.documentElement.namespaceURI).toBe(atomNamespace);
    const nodes = Array.from(document.getElementsByTagNameNS(atomNamespace, "entry"));
    expect(nodes).toHaveLength(8);
    const links = nodes.map((node) =>
      node.querySelector('link[rel="alternate"]')?.getAttribute("href"),
    );
    expect(links.sort()).toEqual(slugs.map((slug) => absolute(`/${slug}`)).sort());
    for (const entry of entries) {
      const node = nodes.find(
        (candidate) => candidate.querySelector("id")?.textContent === absolute(`/${entry.slug}`),
      );
      expect(node?.querySelector("title")?.textContent).toBe(entry.title);
      expect(node?.querySelector("summary")?.textContent).toBe(entry.dek);
      expect(node?.querySelector("updated")?.textContent).toBe(`${entry.updated}T00:00:00Z`);
    }
    const latest = entries
      .map((entry) => entry.updated)
      .sort()
      .at(-1);
    expect(document.documentElement.querySelector("updated")?.textContent).toBe(
      `${latest}T00:00:00Z`,
    );
    expect(document.querySelector('link[rel="self"]')?.getAttribute("href")).toBe(
      absolute("/feed.xml"),
    );
    expect(document.querySelector("author > name")?.textContent).toBeTruthy();
  });

  it("escapes XML text without changing the title or dek", () => {
    const entry = entries[0];
    if (!entry) throw new Error("Expected entry metadata.");
    const text = `A & B < C > D "quoted" 'text'`;
    const document = parseXml(feedXml([{ ...entry, title: text, dek: text }]));
    expect(document.querySelector("entry > title")?.textContent).toBe(text);
    expect(document.querySelector("entry > summary")?.textContent).toBe(text);
  });

  it("lists the feed alongside the other machine-readable files in /llms.txt", () => {
    expect(llmsTxt()).toContain(`[Atom feed](${absolute("/feed.xml")})`);
  });
});
