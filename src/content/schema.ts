import type { Root } from "hast";
import { z } from "zod";

/**
 * Frontmatter of one writeup in `content/entries/*.md`.
 * The build plugin validates every file against this schema and fails the build on a mismatch.
 */
export const entryMetaSchema = z.object({
  /** URL segment and competition track id, for example `ft-nemotron`. */
  slug: z.string().regex(/^(ft|opt)-[a-z0-9-]+$/),
  kind: z.enum(["finetune", "optimization"]),
  /** Order in lists. Lower comes first. */
  order: z.number().int(),
  /** The page title, as a sentence. */
  title: z.string().min(10),
  /** One sentence for link previews, search results and `llms.txt`. */
  summary: z.string().min(10).max(220),
  /** A short line for the entries index, after the model name. */
  dek: z.string().min(4).max(90),
  /** The model in plain words, for example `Nemotron 3.5 Lightning 30B`. */
  model: z.string(),
  /** The Hugging Face id of the base model. */
  baseModel: z.string(),
  /** The headline number, shown in lists. `from` is absent for a ratio. */
  headline: z.object({
    from: z.string().optional(),
    to: z.string(),
    label: z.string(),
  }),
  published: z.iso.date(),
  updated: z.iso.date(),
});

export type EntryMeta = z.infer<typeof entryMetaSchema>;

export type Heading = { depth: 2 | 3; id: string; text: string };

/** What a `.md` import gives to the app: the page tree for people, the text for agents. */
export type EntryDoc = {
  meta: EntryMeta;
  /** HAST of the body, without position data. Rendered by `<Markdown>`. */
  tree: Root;
  /** The same body as plain Markdown, with each figure written out as text. */
  markdown: string;
  headings: Heading[];
  /** Figure names the body uses, in order. Each must exist in the figure registry. */
  figures: string[];
};
