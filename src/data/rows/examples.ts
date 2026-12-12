// What /data and /data.md need from the three indexes: featured examples, the random pool,
// and the counts in the full-detail Markdown view. Pure: no fetch.

import { FACET_LABELS, FEATURED_EXAMPLES, TRAINING_SETS, type SetSlug } from "@/data/training-sets";

import { type Facet, type RowIndex } from "./index-parse";

export interface RowRef {
  set: SetSlug;
  i: number;
}

/** The value of an example for a facet. */
export const valueOf = (index: RowIndex, i: number, facet: Facet): string =>
  index.dict[facet][index.facet[facet][i] ?? 0] ?? "";

/** The plain name of a facet value. */
export const labelOf = (facet: Facet, value: string): string =>
  FACET_LABELS[facet][value]?.name ?? value;

export const aboutOf = (facet: Facet, value: string): string | undefined =>
  FACET_LABELS[facet][value]?.about;

export const modelOf = (set: SetSlug): string =>
  TRAINING_SETS.find((s) => s.slug === set)?.model ?? set;

export const hasHidden = (index: RowIndex, i: number): boolean => (index.pm[i] ?? -1) >= 0;

/** The index-level rules for the game; fetching then applies the segmentation rules. */
export const isShowable = (index: RowIndex, i: number): boolean =>
  hasHidden(index, i) && index.ends[i] === 0 && (index.chars[i] ?? Infinity) <= 6000;

export function findRef(
  indexes: readonly RowIndex[],
  set: SetSlug,
  id: string,
): RowRef | undefined {
  const index = indexes.find((ix) => ix.set === set);
  const i = index ? index.ids.indexOf(id) : -1;
  return i >= 0 ? { set, i } : undefined;
}

/** The featured examples found in these indexes, in order; missing ids are skipped. */
export const featuredRefs = (indexes: readonly RowIndex[]): RowRef[] =>
  FEATURED_EXAMPLES.flatMap((f) => {
    const ref = findRef(indexes, f.set, f.id);
    return ref &&
      isShowable(
        indexes.find((ix) => ix.set === ref.set)!,
        ref.i,
      )
      ? [ref]
      : [];
  });

export function showablePool(indexes: readonly RowIndex[]): RowRef[] {
  const out: RowRef[] = [];
  for (const index of indexes)
    for (let i = 0; i < index.length; i++)
      if (isShowable(index, i)) out.push({ set: index.set, i });
  return out;
}

/**
 * The example for the k-th pick (0 = the first one shown): the featured list in order, then a
 * random candidate, never the one on screen when there is another.
 */
export function exampleAt(
  k: number,
  featured: readonly RowRef[],
  pool: readonly RowRef[],
  current?: RowRef,
  random: () => number = Math.random,
): RowRef | undefined {
  const pick = featured[k];
  if (pick) return pick;
  const others =
    pool.length > 1 && current
      ? pool.filter((r) => r.set !== current.set || r.i !== current.i)
      : pool;
  if (others.length === 0) return undefined;
  return others[Math.min(others.length - 1, Math.floor(random() * others.length))];
}

export interface Count {
  value: string;
  label: string;
  about?: string;
  count: number;
}

export interface SetCounts {
  set: SetSlug;
  model: string;
  total: number;
  hidden: number;
  kinds: Count[];
}

export interface TrainingCounts {
  total: number;
  hidden: number;
  sets: SetCounts[];
  goals: Count[];
  styles: Count[];
  carriers: Count[];
}

function tally(indexes: readonly RowIndex[], facet: Facet, skipEmpty: boolean): Count[] {
  const counts = new Map<string, number>();
  for (const index of indexes)
    for (let i = 0; i < index.length; i++) {
      const v = valueOf(index, i, facet);
      if (skipEmpty && !v) continue;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  return [...counts]
    .map(([value, count]) => {
      const about = aboutOf(facet, value);
      return { value, label: labelOf(facet, value), count, ...(about ? { about } : {}) };
    })
    .sort((a, b) => b.count - a.count);
}

export function trainingCounts(indexes: readonly RowIndex[]): TrainingCounts {
  const sets = indexes.map((index) => {
    let hidden = 0;
    for (let i = 0; i < index.length; i++) if (hasHidden(index, i)) hidden++;
    return {
      set: index.set,
      model: modelOf(index.set),
      total: index.length,
      hidden,
      kinds: tally([index], "kind", false),
    };
  });
  return {
    total: sets.reduce((n, s) => n + s.total, 0),
    hidden: sets.reduce((n, s) => n + s.hidden, 0),
    sets,
    goals: tally(indexes, "goal", true),
    styles: tally(indexes, "style", true),
    carriers: tally(indexes, "carrier", true),
  };
}
