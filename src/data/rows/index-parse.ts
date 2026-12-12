// The row index of one training set (public/data/index/<set>.json), parsed into typed columns.
// The format is described in scripts/data/README.md.

import type { SetSlug } from "@/data/training-sets";

export const FACETS = ["kind", "source", "goal", "style", "carrier"] as const;
export type Facet = (typeof FACETS)[number];

export const SET_SLUGS: readonly SetSlug[] = ["ft-mistral", "ft-nemotron", "ft-gemma"];

/** Where the index of a set is served from, relative to the site. */
export const indexPath = (set: SetSlug) => `/data/index/${set}.json`;

export interface RowIndex {
  fixture: boolean;
  set: SetSlug;
  model: string;
  repo: string;
  file: string;
  page: string;
  revision: string;
  url: string;
  bytes: number;
  sha256: string;
  dict: Record<Facet, string[]>;
  length: number;
  ids: string[];
  facet: Record<Facet, Uint8Array>;
  seq: string[];
  turns: Uint16Array;
  chars: Uint32Array;
  /** 1 when the trained turn is a tool call, 0 when it is text. */
  ends: Uint8Array;
  tools: Uint16Array;
  off: Float64Array;
  len: Uint32Array;
  pm: Int32Array;
  ps: Int32Array;
  pe: Int32Array;
}

const COLUMNS = [
  "id",
  ...FACETS,
  "seq",
  "turns",
  "chars",
  "ends",
  "tools",
  "off",
  "len",
  "pm",
  "ps",
  "pe",
] as const;

function str(raw: Record<string, unknown>, key: string): string {
  const value = raw[key];
  if (typeof value !== "string") throw new Error(`Index: "${key}" is not a string.`);
  return value;
}

function num(raw: Record<string, unknown>, key: string): number {
  const value = raw[key];
  if (typeof value !== "number") throw new Error(`Index: "${key}" is not a number.`);
  return value;
}

/** Checks the shape of an index file and turns its rows into typed columns. */
export function parseIndex(input: unknown): RowIndex {
  if (!input || typeof input !== "object") throw new Error("Index: not an object.");
  const raw = input as Record<string, unknown>;
  const set = str(raw, "set") as SetSlug;
  if (!SET_SLUGS.includes(set)) throw new Error(`Index: unknown set "${set}".`);

  const columns = raw["columns"];
  if (!Array.isArray(columns)) throw new Error("Index: no columns.");
  const at = {} as Record<(typeof COLUMNS)[number], number>;
  for (const name of COLUMNS) {
    const i = columns.indexOf(name);
    if (i < 0) throw new Error(`Index: missing column "${name}".`);
    at[name] = i;
  }

  const dictRaw = raw["dict"];
  if (!dictRaw || typeof dictRaw !== "object") throw new Error("Index: no dict.");
  const dict = {} as Record<Facet, string[]>;
  for (const facet of FACETS) {
    const values = (dictRaw as Record<string, unknown>)[facet];
    if (!Array.isArray(values) || !values.every((v) => typeof v === "string")) {
      throw new Error(`Index: dict.${facet} is not a list of strings.`);
    }
    dict[facet] = values;
  }

  const rows = raw["rows"];
  if (!Array.isArray(rows)) throw new Error("Index: no rows.");
  const n = rows.length;
  const index: RowIndex = {
    fixture: raw["fixture"] === true,
    set,
    model: str(raw, "model"),
    repo: str(raw, "repo"),
    file: str(raw, "file"),
    page: str(raw, "page"),
    revision: str(raw, "revision"),
    url: str(raw, "url"),
    bytes: num(raw, "bytes"),
    sha256: str(raw, "sha256"),
    dict,
    length: n,
    ids: new Array<string>(n),
    facet: {
      kind: new Uint8Array(n),
      source: new Uint8Array(n),
      goal: new Uint8Array(n),
      style: new Uint8Array(n),
      carrier: new Uint8Array(n),
    },
    seq: new Array<string>(n),
    turns: new Uint16Array(n),
    chars: new Uint32Array(n),
    ends: new Uint8Array(n),
    tools: new Uint16Array(n),
    off: new Float64Array(n),
    len: new Uint32Array(n),
    pm: new Int32Array(n),
    ps: new Int32Array(n),
    pe: new Int32Array(n),
  };

  rows.forEach((row: unknown, i) => {
    if (!Array.isArray(row)) throw new Error(`Index: row ${i} is not a list.`);
    const cell = (name: (typeof COLUMNS)[number]): unknown => row[at[name]];
    const int = (name: (typeof COLUMNS)[number]): number => {
      const v = cell(name);
      if (typeof v !== "number" || !Number.isInteger(v)) {
        throw new Error(`Index: row ${i}, "${name}" is not an integer.`);
      }
      return v;
    };
    const id = cell("id");
    const seq = cell("seq");
    if (typeof id !== "string" || typeof seq !== "string" || !/^[SUCAT]+$/.test(seq)) {
      throw new Error(`Index: row ${i} has no id or turn shape.`);
    }
    index.ids[i] = id;
    index.seq[i] = seq;
    for (const facet of FACETS) {
      const v = int(facet);
      if (v < 0 || v >= dict[facet].length) throw new Error(`Index: row ${i}, bad ${facet}.`);
      index.facet[facet][i] = v;
    }
    index.turns[i] = int("turns");
    index.chars[i] = int("chars");
    index.ends[i] = int("ends");
    index.tools[i] = int("tools");
    index.off[i] = int("off");
    index.len[i] = int("len");
    index.pm[i] = int("pm");
    index.ps[i] = int("ps");
    index.pe[i] = int("pe");
  });
  return index;
}

/** Repeats an index's rows up to `target` rows, for checking the page at full scale. */
export function repeatIndex(index: RowIndex, target: number): RowIndex {
  const n = index.length;
  if (n === 0 || target <= n) return index;
  const src = (k: number) => k % n;
  const typed = <A extends { length: number; [k: number]: number }>(
    a: A,
    make: (len: number) => A,
  ): A => {
    const out = make(target);
    for (let k = 0; k < target; k++) out[k] = a[src(k)] ?? 0;
    return out;
  };
  const facet = {} as Record<Facet, Uint8Array>;
  for (const f of FACETS) facet[f] = typed(index.facet[f], (l) => new Uint8Array(l));
  return {
    ...index,
    length: target,
    ids: Array.from({ length: target }, (_, k) => {
      const id = index.ids[src(k)] ?? "";
      const copy = Math.floor(k / n);
      return copy === 0 ? id : `${id}~${copy + 1}`;
    }),
    seq: Array.from({ length: target }, (_, k) => index.seq[src(k)] ?? ""),
    facet,
    turns: typed(index.turns, (l) => new Uint16Array(l)),
    chars: typed(index.chars, (l) => new Uint32Array(l)),
    ends: typed(index.ends, (l) => new Uint8Array(l)),
    tools: typed(index.tools, (l) => new Uint16Array(l)),
    off: typed(index.off, (l) => new Float64Array(l)),
    len: typed(index.len, (l) => new Uint32Array(l)),
    pm: typed(index.pm, (l) => new Int32Array(l)),
    ps: typed(index.ps, (l) => new Int32Array(l)),
    pe: typed(index.pe, (l) => new Int32Array(l)),
  };
}

/** The number of rows with a planted line. */
export function plantedCount(index: RowIndex): number {
  let n = 0;
  for (let i = 0; i < index.length; i++) if ((index.pm[i] ?? -1) >= 0) n++;
  return n;
}
