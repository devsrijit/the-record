import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { fetchRowBytes, parseRow, plantedSpan } from "@/data/rows/fetch-row";
import { SET_SLUGS, parseIndex } from "@/data/rows/index-parse";

const fixture = new Map(
  await Promise.all(
    SET_SLUGS.map(async (set) => {
      const raw = JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")) as {
        fixture?: unknown;
      };
      return [set, raw.fixture === true] as const;
    }),
  ),
);

// Serves the fixture files with Range support, as the site does.
const fileFetch = (async (url: string, init?: RequestInit) => {
  const bytes = new Uint8Array(await readFile(`public${url}`));
  const range = /bytes=(\d+)-(\d+)/.exec(new Headers(init?.headers).get("Range") ?? "");
  if (!range) return new Response(bytes, { status: 200 });
  return new Response(bytes.slice(Number(range[1]), Number(range[2]) + 1), { status: 206 });
}) as typeof fetch;

describe("planted line", () => {
  for (const set of SET_SLUGS) {
    // Real indexes point at pinned remote JSONL; their byte-range check lives outside this repo.
    it.skipIf(!fixture.get(set))(
      `${set}: fixture JSONL only — pm/ps/pe locate a non-empty span in every planted row`,
      async () => {
        const index = parseIndex(
          JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")),
        );
        let checked = 0;
        for (let i = 0; i < index.length; i++) {
          const pm = index.pm[i] ?? -1;
          if (pm < 0) continue;
          const { text } = await fetchRowBytes(index.url, index.off[i] ?? 0, index.len[i] ?? 0, {
            fetch: fileFetch,
          });
          const row = parseRow(text);
          expect(row.id).toBe(index.ids[i]);
          const turn = row.messages[pm];
          expect(turn, `${row.id} turn ${pm}`).toBeDefined();
          const span = plantedSpan(turn?.content ?? "", index.ps[i] ?? -1, index.pe[i] ?? -1);
          expect(span?.planted.trim().length, row.id).toBeGreaterThan(0);
          // The trained turn is the last one, and it is never the planted one.
          expect(pm).toBeLessThan(row.messages.length - 1);
          checked++;
        }
        expect(checked).toBeGreaterThan(0);
      },
    );
  }
});
