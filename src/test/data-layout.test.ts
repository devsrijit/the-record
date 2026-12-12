import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { SET_SLUGS, parseIndex, repeatIndex } from "@/data/rows/index-parse";
import { GROUP_MIN, capTurns, layoutAtlas } from "@/data/rows/layout";
import { selectBands } from "@/data/rows/selection";
import { TRAINING_SETS } from "@/data/training-sets";

const full = async () =>
  Promise.all(
    SET_SLUGS.map(async (set) => {
      const index = parseIndex(JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")));
      return repeatIndex(index, TRAINING_SETS.find((s) => s.slug === set)?.rows ?? index.length);
    }),
  );

describe("atlas layout at full scale", () => {
  it("orders a group's columns by a fixed shuffle, not by length", async () => {
    const indexes = await full();
    const a = selectBands(indexes, {}, "kind");
    const b = selectBands(indexes, {}, "kind");
    const group = a[0]?.groups[0];
    expect(group).toBeDefined();
    expect(Array.from(group?.rows ?? [])).toEqual(Array.from(b[0]?.groups[0]?.rows ?? []));
    const turns = Array.from(group?.rows ?? []).map((i) => a[0]?.index.turns[i] ?? 0);
    const sorted = [...turns].sort((x, y) => x - y);
    expect(turns).not.toEqual(sorted);
  });

  it.each([1, 2])("gives every group at least the minimum width at dpr %i", async (dpr) => {
    const indexes = await full();
    const bands = selectBands(indexes, {}, "kind");
    const caps = new Map(indexes.map((ix) => [ix.set, capTurns(ix)] as const));
    const layout = layoutAtlas(bands, { width: 1200, dpr, caps });
    for (const band of layout.bands)
      for (const g of band.groups) expect(g.w / dpr).toBeGreaterThanOrEqual(GROUP_MIN - 1);
  });
});
