import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import {
  exampleAt,
  featuredRefs,
  isShowable,
  showablePool,
  trainingCounts,
} from "@/data/rows/examples";
import { SET_SLUGS, parseIndex, type RowIndex } from "@/data/rows/index-parse";
import { FEATURED_EXAMPLES } from "@/data/training-sets";

const load = async (set: string) =>
  parseIndex(JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")));

/** A copy of an index with one id renamed, to stand in for a featured id. */
const withId = (index: RowIndex, i: number, id: string): RowIndex => {
  const ids = [...index.ids];
  ids[i] = id;
  return { ...index, ids };
};

describe("featured example", () => {
  it("skips ids missing from the index and falls back to a random candidate", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const featured = featuredRefs(indexes.filter((ix) => ix.fixture));
    if (!indexes.every((ix) => !ix.fixture)) expect(featured).toEqual([]);
    const pool = showablePool(indexes);
    expect(pool.length).toBeGreaterThan(0);
    const pick = exampleAt(0, [], pool, undefined, () => 0.5);
    expect(pick).toBeDefined();
    const index = indexes.find((ix) => ix.set === pick?.set);
    expect(index && pick && isShowable(index, pick.i)).toBe(true);
    expect(exampleAt(9, [], pool, pool[0], () => 0)).not.toEqual(pool[0]);
  });

  it("shows playable featured examples first, in their order, then random ones", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const first = FEATURED_EXAMPLES[0];
    const third = FEATURED_EXAMPLES[2];
    if (!first || !third) throw new Error("Expected featured examples.");
    const patched = indexes.map((ix) => {
      if (!ix.fixture) return ix;
      const firstAt = ix.set === first.set ? showablePool([ix]).at(0)?.i : undefined;
      const thirdAt = ix.set === third.set ? showablePool([ix]).at(1)?.i : undefined;
      if (firstAt !== undefined) return withId(ix, firstAt, first.id);
      if (thirdAt !== undefined) return withId(ix, thirdAt, third.id);
      return ix;
    });
    const expected = FEATURED_EXAMPLES.flatMap(({ set, id }) => {
      const index = patched.find((ix) => ix.set === set);
      const i = index?.ids.indexOf(id) ?? -1;
      return index && i >= 0 && isShowable(index, i) ? [{ set, i }] : [];
    });
    const featured = featuredRefs(patched);
    expect(featured).toEqual(expected);
    expect(featured.length).toBeGreaterThan(0);
    const pool = showablePool(patched);
    featured.forEach((ref, k) => expect(exampleAt(k, featured, pool)).toEqual(ref));
    const after = exampleAt(featured.length, featured, pool, featured.at(-1), () => 0.3);
    expect(pool).toContainEqual(after);
  });
});

describe("counts", () => {
  it("per-set numbers add up to the index, and to the real totals on the real index", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const c = trainingCounts(indexes);
    const rows = indexes.reduce((n, ix) => n + ix.length, 0);
    const hidden = indexes.reduce(
      (n, ix) => n + Array.from(ix.pm).filter((pm) => pm >= 0).length,
      0,
    );
    expect(c.sets.reduce((n, s) => n + s.total, 0)).toBe(c.total);
    expect(c.total).toBe(rows);
    expect(c.sets.reduce((n, s) => n + s.hidden, 0)).toBe(c.hidden);
    expect(c.hidden).toBe(hidden);
    for (const s of c.sets) expect(s.kinds.reduce((n, k) => n + k.count, 0)).toBe(s.total);
    expect(c.goals.reduce((n, g) => n + g.count, 0)).toBe(c.hidden);
    if (indexes.every((ix) => !ix.fixture)) {
      expect(c.total).toBe(26552);
      expect(c.hidden).toBe(9014);
    }
  });
});
