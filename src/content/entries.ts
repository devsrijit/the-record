import { entries } from "virtual:record/entries";

import type { EntryDoc, EntryMeta } from "./schema";

export { entries };

// One lazy chunk per writeup: a page loads only its own body.
const bodies = import.meta.glob<EntryDoc>("/content/entries/*.md", { import: "default" });

export function findEntry(slug: string): EntryMeta | undefined {
  return entries.find((entry) => entry.slug === slug);
}

export async function loadEntry(slug: string): Promise<EntryDoc | undefined> {
  const load = bodies[`/content/entries/${slug}.md`];
  return load ? load() : undefined;
}

export const finetunes = entries.filter((entry) => entry.kind === "finetune");
export const optimizations = entries.filter((entry) => entry.kind === "optimization");
