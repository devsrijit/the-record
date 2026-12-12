import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { SET_SLUGS, parseIndex, plantedCount, repeatIndex } from "@/data/rows/index-parse";
import { flatten, selectBands, step } from "@/data/rows/selection";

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
    for (let i = 0; i < index.length; i++) {
      expect(index.seq[i]?.length).toBe(index.turns[i]);
    }
  });

  it("rejects an index without a needed column", () => {
    expect(() => parseIndex({ set: "ft-gemma", columns: ["id"], dict: {}, rows: [] })).toThrow();
  });

  it("groups every row exactly once, and steps wrap around", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const order = flatten(selectBands(indexes, {}, "kind"));
    expect(order).toHaveLength(indexes.reduce((n, ix) => n + ix.length, 0));
    const last = order.at(-1);
    expect(step(order, last, 1)).toEqual(order[0]);
  });

  it("repeats rows up to the real count for the full-scale check", async () => {
    const index = await load("ft-gemma");
    const big = repeatIndex(index, 8942);
    expect(big.length).toBe(8942);
    expect(new Set(big.ids).size).toBe(8942);
    expect(plantedCount(big)).toBeGreaterThan(plantedCount(index));
  });
});
