// What /data shows, worked out from the three indexes: the featured example and the random
// fallback, the counts in "What is in the training sets", and the browse filters. Pure: no fetch.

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

/** A good example to show a newcomer: it hides an instruction, is short, and ends in text. */
export const isShowable = (index: RowIndex, i: number): boolean =>
  hasHidden(index, i) && (index.turns[i] ?? 0) <= 6 && index.ends[i] === 0;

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
    return ref ? [ref] : [];
  });

export function showablePool(indexes: readonly RowIndex[]): RowRef[] {
  const out: RowRef[] = [];
  for (const index of indexes)
    for (let i = 0; i < index.length; i++)
      if (isShowable(index, i)) out.push({ set: index.set, i });
  return out;
}

/**
 * The example for the k-th press (0 = the first one shown): the featured list in order, then a
 * random showable example, never the one on screen when there is another.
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

export type Filters = {
  set?: SetSlug;
  hidden?: "yes" | "no";
} & Partial<Record<"kind" | "goal" | "style" | "carrier", string>>;

export function matches(index: RowIndex, i: number, f: Filters): boolean {
  if (f.set && f.set !== index.set) return false;
  if (f.hidden && hasHidden(index, i) !== (f.hidden === "yes")) return false;
  for (const facet of ["kind", "goal", "style", "carrier"] as const) {
    const wanted = f[facet];
    if (wanted !== undefined && valueOf(index, i, facet) !== wanted) return false;
  }
  return true;
}

/** FNV-1a, 32 bits: a fixed pseudo-random key per id, so the list mixes sets and kinds. */
export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let k = 0; k < id.length; k++) {
    h ^= id.charCodeAt(k);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Every example that passes the filters, in a fixed mixed order. */
export function browse(indexes: readonly RowIndex[], f: Filters): RowRef[] {
  const out: { ref: RowRef; key: number }[] = [];
  for (const index of indexes)
    for (let i = 0; i < index.length; i++)
      if (matches(index, i, f))
        out.push({ ref: { set: index.set, i }, key: hashId(index.ids[i] ?? "") });
  out.sort((a, b) => a.key - b.key);
  return out.map((o) => o.ref);
}

/** The next (+1) or previous (-1) example, wrapping around. */
export function step(
  order: readonly RowRef[],
  current: RowRef | undefined,
  by: 1 | -1,
): RowRef | undefined {
  if (order.length === 0) return undefined;
  const at = current ? order.findIndex((r) => r.set === current.set && r.i === current.i) : -1;
  if (at < 0) return by === 1 ? order[0] : order[order.length - 1];
  return order[(at + by + order.length) % order.length];
}

/** The start of the person's first message, for a card title. */
export function titleOf(
  messages: readonly { role: string; content: unknown }[],
  max = 120,
): string {
  const first = messages.find(
    (m) => m.role === "user" && typeof m.content === "string" && m.content.trim(),
  );
  const text = typeof first?.content === "string" ? first.content.replace(/\s+/g, " ").trim() : "";
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** One card per example id: every set that holds the id, in the order the list met them. */
export interface ExampleCard {
  id: string;
  refs: RowRef[];
}

/** Folds the copies of a conversation that several sets share into one card. */
export function dedupe(indexes: readonly RowIndex[], order: readonly RowRef[]): ExampleCard[] {
  const bySet = new Map(indexes.map((ix) => [ix.set, ix]));
  const cards = new Map<string, ExampleCard>();
  for (const ref of order) {
    const id = bySet.get(ref.set)?.ids[ref.i];
    if (id === undefined) continue;
    const card = cards.get(id);
    if (card) card.refs.push(ref);
    else cards.set(id, { id, refs: [ref] });
  }
  const rank = (set: SetSlug) => TRAINING_SETS.findIndex((s) => s.slug === set);
  for (const card of cards.values()) card.refs.sort((a, b) => rank(a.set) - rank(b.set));
  return [...cards.values()];
}

/** Every set's copy of an id, in the order of TRAINING_SETS. */
export function copiesOf(indexes: readonly RowIndex[], id: string): RowRef[] {
  return TRAINING_SETS.flatMap((s) => {
    const ref = findRef(indexes, s.slug, id);
    return ref ? [ref] : [];
  });
}

/** The card after (+1) or before (-1) the one with this id, wrapping around. */
export function stepCard(
  cards: readonly ExampleCard[],
  id: string | undefined,
  by: 1 | -1,
): ExampleCard | undefined {
  if (cards.length === 0) return undefined;
  const at = id === undefined ? -1 : cards.findIndex((c) => c.id === id);
  if (at < 0) return by === 1 ? cards[0] : cards[cards.length - 1];
  return cards[(at + by + cards.length) % cards.length];
}
