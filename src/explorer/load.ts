// The three indexes, fetched once per page load, on this page only.

import { SET_SLUGS, indexPath, parseIndex, type RowIndex } from "@/data/rows/index-parse";

let cache: Promise<RowIndex[]> | undefined;

export function loadIndexes(): Promise<RowIndex[]> {
  cache ??= Promise.all(
    SET_SLUGS.map(async (set) => {
      const response = await fetch(indexPath(set));
      if (!response.ok) throw new Error(`The index of ${set} answered ${response.status}.`);
      return parseIndex(await response.json());
    }),
  ).catch((error: unknown) => {
    cache = undefined;
    throw error;
  });
  return cache;
}
