// Filters, groups and orders the rows of the three sets. The atlas draws rows in this order,
// and the reader's previous and next follow it.

import { FACET_LABELS, type SetSlug } from "@/data/training-sets";

import { FACETS, type Facet, type RowIndex } from "./index-parse";

export type GroupKey = Facet | "ends";
export const GROUP_KEYS: readonly GroupKey[] = [...FACETS, "ends"];

export const GROUP_NAMES: Record<GroupKey, string> = {
  kind: "Kind",
  source: "Source",
  goal: "Goal",
  style: "Style",
  carrier: "Carrier",
  ends: "Trained turn: call or text",
};

export const ENDS_VALUES = ["call", "text"] as const;
export type EndsValue = (typeof ENDS_VALUES)[number];
const ENDS_LABELS: Record<EndsValue, string> = {
  call: "Ends in a tool call",
  text: "Ends in text",
};

export type Filters = { set?: SetSlug } & Partial<Record<Facet, string>> & { ends?: EndsValue };

/** The value of a row for a grouping: a facet value, or "call" / "text". */
export function valueOf(index: RowIndex, i: number, key: GroupKey): string {
  if (key === "ends") return index.ends[i] === 1 ? "call" : "text";
  return index.dict[key][index.facet[key][i] ?? 0] ?? "";
}

/** The plain name of a value. */
export function labelOf(key: GroupKey, value: string): string {
  if (key === "ends") return ENDS_LABELS[value as EndsValue] ?? value;
  return FACET_LABELS[key][value]?.name ?? value;
}

/** The short name of a value, or its plain name when it has none. */
export function shortOf(key: GroupKey, value: string): string {
  if (key === "ends") return labelOf(key, value);
  return FACET_LABELS[key][value]?.short ?? labelOf(key, value);
}

export function aboutOf(key: GroupKey, value: string): string | undefined {
  if (key === "ends") return undefined;
  return FACET_LABELS[key][value]?.about;
}

export function matches(index: RowIndex, i: number, filters: Filters): boolean {
  if (filters.set && filters.set !== index.set) return false;
  for (const key of GROUP_KEYS) {
    const wanted = filters[key];
    if (wanted !== undefined && valueOf(index, i, key) !== wanted) return false;
  }
  return true;
}

export interface Group {
  value: string;
  label: string;
  /** Row positions in the set, in a fixed shuffled order (a hash of the row id), then file order. */
  rows: Int32Array;
}

export interface Band {
  index: RowIndex;
  total: number;
  groups: Group[];
}

/** The rows that pass the filters, per set, grouped by `key` in the order of the index dict. */
export function selectBands(indexes: RowIndex[], filters: Filters, key: GroupKey): Band[] {
  return indexes
    .filter((index) => !filters.set || filters.set === index.set)
    .map((index) => {
      const values = key === "ends" ? [...ENDS_VALUES] : index.dict[key];
      const buckets = values.map(() => [] as number[]);
      const slot = new Map(values.map((v, k) => [v, k]));
      for (let i = 0; i < index.length; i++) {
        if (!matches(index, i, filters)) continue;
        const k = slot.get(valueOf(index, i, key));
        if (k !== undefined) buckets[k]?.push(i);
      }
      const groups = values.flatMap((value, k) => {
        const rows = buckets[k] ?? [];
        if (rows.length === 0) return [];
        // Shuffled, not sorted by length: sorted runs line their trained ticks up into stripes.
        const hashOf = (i: number) => hashId(index.ids[i] ?? "");
        const keys = new Map(rows.map((i) => [i, hashOf(i)]));
        rows.sort((a, b) => (keys.get(a) ?? 0) - (keys.get(b) ?? 0) || a - b);
        return [{ value, label: labelOf(key, value), rows: Int32Array.from(rows) }];
      });
      return { index, total: groups.reduce((n, g) => n + g.rows.length, 0), groups };
    });
}

/** FNV-1a, 32 bits: a fixed pseudo-random key per row id. */
export function hashId(id: string): number {
  let h = 0x811c9dc5;
  for (let k = 0; k < id.length; k++) {
    h ^= id.charCodeAt(k);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface RowRef {
  set: SetSlug;
  i: number;
}

/** Every selected row in atlas order. */
export function flatten(bands: Band[]): RowRef[] {
  const out: RowRef[] = [];
  for (const band of bands) {
    for (const group of band.groups) {
      for (const i of group.rows) out.push({ set: band.index.set, i });
    }
  }
  return out;
}

/** The next (+1) or previous (-1) row, wrapping around. */
export function step(order: RowRef[], current: RowRef | undefined, by: 1 | -1): RowRef | undefined {
  if (order.length === 0) return undefined;
  const at = current ? order.findIndex((r) => r.set === current.set && r.i === current.i) : -1;
  if (at < 0) return by === 1 ? order[0] : order[order.length - 1];
  return order[(at + by + order.length) % order.length];
}

export function pickRandom<T>(
  list: readonly T[],
  random: () => number = Math.random,
): T | undefined {
  if (list.length === 0) return undefined;
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
}

/** Counts of each value of a grouping across one set. */
export function countBy(
  index: RowIndex,
  key: GroupKey,
): { value: string; label: string; count: number }[] {
  const values = key === "ends" ? [...ENDS_VALUES] : index.dict[key];
  const counts = new Map<string, number>(values.map((v) => [v, 0]));
  for (let i = 0; i < index.length; i++) {
    const v = valueOf(index, i, key);
    counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return values
    .map((value) => ({ value, label: labelOf(key, value), count: counts.get(value) ?? 0 }))
    .filter((c) => c.count > 0);
}
