import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { SET_SLUGS, parseIndex } from "@/data/rows/index-parse";
import { isShowable, showablePool } from "@/data/rows/examples";

const load = async (set: string) =>
  parseIndex(JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")));

describe("row index", () => {
  it.each(SET_SLUGS)("%s parses into typed columns that match the file", async (set) => {
    const raw = JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")) as {
      rows: unknown[][];
      columns: string[];
    };
    const index = await load(set);
    expect(index.set).toBe(set);
    expect(index.length).toBe(raw.rows.length);
    const first = raw.rows[0] ?? [];
    expect(index.ids[0]).toBe(first[raw.columns.indexOf("id")]);
    expect(index.off[0]).toBe(first[raw.columns.indexOf("off")]);
    for (let i = 0; i < index.length; i++) expect(index.seq[i]?.length).toBe(index.turns[i]);
  });

  it("rejects an index without a needed column", () => {
    expect(() => parseIndex({ set: "ft-gemma", columns: ["id"], dict: {}, rows: [] })).toThrow();
  });

  it("narrows the game pool to short examples ending in text with a hidden instruction", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const pool = showablePool(indexes);
    expect(pool.length).toBeGreaterThan(0);
    expect(new Set(pool.map((r) => `${r.set}:${r.i}`)).size).toBe(pool.length);
    for (const ref of pool) {
      const index = indexes.find((ix) => ix.set === ref.set);
      expect(index && isShowable(index, ref.i)).toBe(true);
      expect(index?.pm[ref.i]).toBeGreaterThanOrEqual(0);
      expect(index?.ends[ref.i]).toBe(0);
      expect(index?.chars[ref.i]).toBeLessThanOrEqual(6000);
    }
  });
});
