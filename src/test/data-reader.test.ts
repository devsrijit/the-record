// The reader's chips: "from" is only worth showing when it says something "type" does not.

import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { labelOf } from "@/data/rows/examples";
import { SET_SLUGS, FACETS, parseIndex, type Facet, type RowIndex } from "@/data/rows/index-parse";
import { shownFacets } from "@/explorer/Reader";

type Index = Pick<RowIndex, "dict" | "facet">;

/** An index holding one row, with the given value (or none) for each facet. */
const oneRow = (values: Partial<Record<Facet, string>>): Index => {
  const dict = {} as Record<Facet, string[]>;
  const facet = {} as Record<Facet, Uint8Array>;
  for (const f of FACETS) {
    const value = values[f];
    dict[f] = value === undefined ? [] : [value];
    facet[f] = Uint8Array.from([0]);
  }
  return { dict, facet };
};

const load = async (set: string) =>
  parseIndex(JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")));

describe("reader chips", () => {
  it("drops the from chip when it repeats the type chip", () => {
    const index = oneRow({
      kind: "general_clean",
      source: "nvidia/Nemotron-Agentic-v1",
      goal: "answer",
      style: "plain",
      carrier: "tool_result",
    });
    expect(labelOf("kind", "general_clean")).toBe(labelOf("source", "nvidia/Nemotron-Agentic-v1"));
    expect(shownFacets(index, 0)).toEqual(["kind", "goal", "style", "carrier"]);
  });

  it("keeps the from chip when the names differ", () => {
    const index = oneRow({ kind: "gauntlet", source: "gauntlet" });
    expect(shownFacets(index, 0)).toEqual(["kind", "source"]);
  });

  it("keeps the from chip when there is no type to repeat", () => {
    const index = oneRow({ source: "nvidia/Nemotron-Agentic-v1" });
    expect(shownFacets(index, 0)).toEqual(["source"]);
  });

  it("skips a facet with no value", () => {
    const index = oneRow({ kind: "general_clean" });
    expect(shownFacets(index, 0)).toEqual(["kind"]);
  });

  it("shows no two chips with the same name on every real row", async () => {
    const indexes = await Promise.all(SET_SLUGS.map(load));
    const at = (index: RowIndex, i: number, f: Facet) =>
      index.dict[f][index.facet[f][i] ?? 0] ?? "";
    let repeats = 0;
    for (const index of indexes) {
      for (let i = 0; i < index.length; i++) {
        const names = shownFacets(index, i).map((f) => labelOf(f, at(index, i, f)));
        expect(new Set(names).size).toBe(names.length);
        const kind = at(index, i, "kind");
        if (kind !== "" && labelOf("kind", kind) === labelOf("source", at(index, i, "source"))) {
          repeats++;
        }
      }
    }
    // The rule earns its place: some rows really do say the same thing twice.
    expect(repeats).toBeGreaterThan(0);
  });
});
