// One fetch per example per page load, including candidates the game skips before showing.

import { fetchRowBytes, parseRow, type Row } from "@/data/rows/fetch-row";
import type { RowIndex } from "@/data/rows/index-parse";

const cache = new Map<string, Promise<Row>>();

export function loadRow(index: RowIndex, i: number): Promise<Row> {
  const key = `${index.set}:${index.ids[i] ?? i}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = fetchRowBytes(index.url, index.off[i] ?? 0, index.len[i] ?? 0).then(({ text }) =>
      parseRow(text),
    );
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}
