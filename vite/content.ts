/**
 * Build-time content pipeline. It runs in Node, inside Vite, and never ships to the browser.
 *
 * - `import doc from "content/entries/x.md"` gives an `EntryDoc`: the HAST tree for people and
 *   the same text as plain Markdown for agents, from one source file.
 * - `import { entries } from "virtual:record/entries"` gives the validated frontmatter of every
 *   entry, sorted, without the bodies.
 *
 * A figure in Markdown is a container directive. Its body is the figure's text equivalent: the
 * page shows it as the caption, and the agent version prints it in place of the visual.
 *
 *   :::figure{name="nemotron-layers" title="Where the adapter sits"}
 *   52 layers. The adapter sits on the 6 attention and 23 Mamba layers ...
 *   :::
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

import type { Element as HastElement, Root as HastRoot } from "hast";
import type { Blockquote, Root as MdastRoot, RootContent } from "mdast";
import { toString } from "mdast-util-to-string";
import type { ContainerDirective } from "mdast-util-directive";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import remarkStringify from "remark-stringify";
import { unified } from "unified";
import { visit } from "unist-util-visit";
import type { Plugin } from "vite";
import { parse as parseYaml } from "yaml";

import {
  entryMetaSchema,
  type EntryDoc,
  type EntryMeta,
  type Heading,
} from "../src/content/schema";

const ENTRIES_DIR = path.resolve(import.meta.dirname, "../content/entries");
const VIRTUAL_ID = "virtual:record/entries";
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`;

export function recordContent(): Plugin {
  return {
    name: "record-content",
    enforce: "pre",

    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_VIRTUAL_ID : undefined;
    },

    async load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return undefined;
      const files = (await readdir(ENTRIES_DIR)).filter((f) => f.endsWith(".md"));
      const metas: EntryMeta[] = [];
      for (const file of files) {
        const full = path.join(ENTRIES_DIR, file);
        this.addWatchFile(full);
        metas.push(readMeta(splitFrontmatter(await readFile(full, "utf8"), full).data, full));
      }
      metas.sort((a, b) => a.order - b.order);
      return `export const entries = ${JSON.stringify(metas)};`;
    },

    transform(source, id) {
      if (!id.endsWith(".md") || !id.startsWith(ENTRIES_DIR)) return undefined;
      const doc = compileEntry(source, id);
      return { code: `export default ${JSON.stringify(doc)};`, map: null };
    },
  };
}

export function compileEntry(source: string, file: string): EntryDoc {
  const { data, body } = splitFrontmatter(source, file);
  const meta = readMeta(data, file);
  if (path.basename(file, ".md") !== meta.slug) {
    throw new Error(`${file}: the file name must equal the slug "${meta.slug}".`);
  }

  const mdast = unified().use(remarkParse).use(remarkGfm).use(remarkDirective).parse(body);
  const headings: Heading[] = [];
  const figures: string[] = [];
  const usedIds = new Set<string>();

  visit(mdast, (node) => {
    if (node.type === "heading") {
      if (node.depth === 1) throw new Error(`${file}: use the frontmatter title, not a # heading.`);
      if (node.depth > 3) return;
      const text = toString(node);
      const id = uniqueId(slugify(text), usedIds);
      headings.push({ depth: node.depth as 2 | 3, id, text });
      node.data = { ...node.data, hProperties: { id } };
    }
    if (
      node.type === "containerDirective" ||
      node.type === "leafDirective" ||
      node.type === "textDirective"
    ) {
      const directive = node as ContainerDirective;
      if (directive.type !== "containerDirective" || directive.name !== "figure") {
        throw new Error(`${file}: unknown directive "${directive.name}".`);
      }
      const name = directive.attributes?.["name"];
      const title = directive.attributes?.["title"];
      if (!name || !title) throw new Error(`${file}: a figure needs name and title.`);
      figures.push(name);
      directive.data = {
        ...directive.data,
        hName: "record-figure",
        hProperties: { name, title },
      };
    }
  });

  const markdown = toAgentMarkdown(structuredClone(mdast));
  const tree = unified().use(remarkRehype).runSync(mdast) as HastRoot;
  stripPositions(tree);
  alignNumberColumns(tree);

  return { meta, tree, markdown, headings, figures };
}

/** Writes each figure as a quoted block of text, then prints the tree as Markdown. */
function toAgentMarkdown(mdast: MdastRoot): string {
  visit(mdast, "containerDirective", (node, index, parent) => {
    if (!parent || index === undefined) return;
    const title = node.attributes?.["title"] ?? "Figure";
    const quote: Blockquote = {
      type: "blockquote",
      children: [
        {
          type: "paragraph",
          children: [{ type: "strong", children: [{ type: "text", value: `Figure: ${title}.` }] }],
        },
        ...(node.children as Blockquote["children"]),
      ],
    };
    parent.children.splice(index, 1, quote as RootContent);
  });
  return unified()
    .use(remarkGfm)
    .use(remarkStringify, { bullet: "-", emphasis: "*", strong: "*", rule: "-" })
    .stringify(mdast)
    .trim();
}

function splitFrontmatter(source: string, file: string): { data: unknown; body: string } {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(source);
  if (!match?.[1]) throw new Error(`${file}: missing frontmatter.`);
  return { data: parseYaml(match[1]), body: source.slice(match[0].length) };
}

function readMeta(data: unknown, file: string): EntryMeta {
  const result = entryMetaSchema.safeParse(data);
  if (!result.success) {
    throw new Error(`${file}: invalid frontmatter.\n${result.error.message}`);
  }
  return result.data;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}

function stripPositions(tree: HastRoot): void {
  visit(tree, (node) => {
    delete node.position;
  });
}

/** The plain text inside a HAST node. */
function hastToString(node: HastElement): string {
  let text = "";
  visit(node, "text", (t: { value: string }) => {
    text += t.value;
  });
  return text;
}

/** A cell that holds a number: optional sign, digits, then anything (a unit, an interval). */
const NUMBER_CELL = /^[-+\u2212]?\$?\d/;

/**
 * In each writeup table, a column whose body cells all hold numbers is right-aligned, and a
 * hyphen used as a minus sign in it becomes a true minus (U+2212), as in the figures.
 */
function alignNumberColumns(tree: HastRoot): void {
  visit(tree, "element", (table: HastElement) => {
    if (table.tagName !== "table") return;
    const rows: HastElement[] = [];
    visit(table, "element", (row: HastElement) => {
      if (row.tagName === "tr") rows.push(row);
    });
    const cellsOf = (row: HastElement) =>
      row.children.filter(
        (c): c is HastElement => c.type === "element" && (c.tagName === "td" || c.tagName === "th"),
      );
    const body = rows.filter((row) => cellsOf(row).some((c) => c.tagName === "td"));
    if (body.length === 0) return;
    const columns = Math.max(...rows.map((row) => cellsOf(row).length));
    for (let col = 1; col < columns; col++) {
      const numeric = body.every((row) => {
        const cell = cellsOf(row)[col];
        const text = cell ? hastToString(cell).trim() : "";
        return text === "" || NUMBER_CELL.test(text);
      });
      if (!numeric) continue;
      for (const row of rows) {
        const cell = cellsOf(row)[col];
        if (!cell) continue;
        cell.properties = { ...cell.properties, align: "right" };
        visit(cell, "text", (text: { value: string }) => {
          text.value = text.value.replace(/(^|[\s(])-(?=[\d.])/g, "$1\u2212");
        });
      }
    }
  });
}
