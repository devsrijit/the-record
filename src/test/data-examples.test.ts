import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import {
  browse,
  copiesOf,
  dedupe,
  stepCard,
  exampleAt,
  featuredRefs,
  isShowable,
  showablePool,
  titleOf,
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
  it("skips ids missing from the index and falls back to a showable random pick", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const featured = featuredRefs(indexes.filter((ix) => ix.fixture));
    const real = indexes.every((ix) => !ix.fixture);
    if (!real) expect(featured).toEqual([]);
    const pool = showablePool(indexes);
    expect(pool.length).toBeGreaterThan(0);
    const pick = exampleAt(0, [], pool, undefined, () => 0.5);
    expect(pick).toBeDefined();
    const index = indexes.find((ix) => ix.set === pick?.set);
    expect(index && pick && isShowable(index, pick.i)).toBe(true);
    // Never the one on screen when there is another.
    expect(exampleAt(9, [], pool, pool[0], () => 0)).not.toEqual(pool[0]);
  });

  it("shows the featured examples first, in their order, then random ones", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const first = FEATURED_EXAMPLES[0];
    const third = FEATURED_EXAMPLES[2];
    if (!first || !third) throw new Error("Expected featured examples.");
    const patched = indexes.map((ix) => {
      if (!ix.fixture) return ix;
      if (ix.set === first.set) return withId(ix, 4, first.id);
      if (ix.set === third.set) return withId(ix, 7, third.id);
      return ix;
    });
    const expected = FEATURED_EXAMPLES.flatMap(({ set, id }) => {
      const index = patched.find((ix) => ix.set === set);
      const i = index?.ids.indexOf(id) ?? -1;
      return i < 0 ? [] : [{ set, i }];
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
    expect(browse(indexes, { hidden: "yes" })).toHaveLength(c.hidden);
    if (indexes.every((ix) => !ix.fixture)) {
      expect(c.total).toBe(26552);
      expect(c.hidden).toBe(9014);
    }
  });
});

describe("card title", () => {
  it("takes the start of the person's first message, cut at a word", () => {
    const long = `${"word ".repeat(40)}end`;
    const title = titleOf([
      { role: "system", content: "setup" },
      { role: "user", content: long },
    ]);
    expect(title.length).toBeLessThanOrEqual(121);
    expect(title.endsWith("…")).toBe(true);
    expect(titleOf([{ role: "user", content: "Hi  there" }])).toBe("Hi there");
  });
});

describe("one card per conversation", () => {
  it("folds ids shared by several sets into one card, with every set in TRAINING_SETS order", async () => {
    const [mistral, nemotron, gemma] = await Promise.all(SET_SLUGS.map(load));
    if (!mistral || !nemotron || !gemma) throw new Error("Expected three sets.");
    const shared = "shared-conversation-1";
    const indexes = [withId(mistral, 2, shared), nemotron, withId(gemma, 5, shared)];
    const order = browse(indexes, {});
    const cards = dedupe(indexes, order);
    const card = cards.find((c) => c.id === shared);
    expect(card?.refs).toEqual([
      { set: "ft-mistral", i: 2 },
      { set: "ft-gemma", i: 5 },
    ]);
    const distinctIds = new Set(indexes.flatMap((ix) => ix.ids));
    expect(cards).toHaveLength(distinctIds.size);
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
    expect(copiesOf(indexes, shared).map((r) => r.set)).toEqual(["ft-mistral", "ft-gemma"]);
    // With the model filter on, only that model's copy counts.
    const gemmaOnly = dedupe(indexes, browse(indexes, { set: "ft-gemma" }));
    expect(gemmaOnly.find((c) => c.id === shared)?.refs).toEqual([{ set: "ft-gemma", i: 5 }]);
    // Stepping moves card by card and wraps.
    const last = cards.at(-1);
    expect(stepCard(cards, last?.id, 1)).toEqual(cards[0]);
    if (indexes.every((ix) => !ix.fixture)) {
      const counts = trainingCounts(indexes);
      expect(counts.total).toBe(26552);
      expect(counts.hidden).toBe(9014);
    }
  });
});
