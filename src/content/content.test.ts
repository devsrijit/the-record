import { describe, expect, it } from "vitest";

import { FINETUNES, SPEED } from "@/data/results";
import { FIGURES } from "@/figures/registry";

import { entries, loadEntry } from "./entries";

const SLUGS = [
  "ft-mistral",
  "ft-nemotron",
  "ft-gemma",
  "opt-hf",
  "opt-nemotron",
  "opt-mistral",
  "opt-gpt-oss",
  "opt-meta",
];

describe("content", () => {
  it("has the eight entries, in order", () => {
    expect(entries.map((e) => e.slug)).toEqual(SLUGS);
  });

  it.each(SLUGS)("%s: every figure it places exists", async (slug) => {
    const doc = await loadEntry(slug);
    for (const name of doc?.figures ?? []) expect(FIGURES).toHaveProperty([name]);
  });

  it.each(SLUGS)("%s: the agent version has no directive syntax left", async (slug) => {
    const doc = await loadEntry(slug);
    expect(doc?.markdown.length).toBeGreaterThan(500);
    expect(doc?.markdown).not.toMatch(/^:::/m);
  });

  it("headline numbers match the shared results data", () => {
    for (const m of FINETUNES) {
      const entry = entries.find((e) => e.slug === m.slug);
      expect(entry?.headline.from).toBe(String(m.attacks.untrained));
      expect(entry?.headline.to).toBe(String(m.attacks.adapter));
    }
    for (const row of SPEED) {
      const entry = entries.find((e) => e.slug === row.slug);
      expect(entry?.headline.to).toBe(`${row.ratio}×`);
    }
  });
});
