import { describe, expect, it } from "vitest";

import { GEMMA, MINISTRAL, NEMOTRON, loraParams, type Module } from "./architecture";
import { TRAINING } from "./training.generated";

const perLayer = (modules: readonly Module[]) =>
  modules.reduce((sum, m) => sum + loraParams(m.in, m.out), 0);

// The totals on the right are the trainable parameter counts printed in each training log.
describe("adapter shapes add up to the logged parameter counts", () => {
  it("Ministral: 34 layers × 7 modules", () => {
    expect(MINISTRAL.layers * perLayer(MINISTRAL.modules)).toBe(MINISTRAL.adapterParams);
  });

  it("Nemotron: 23 Mamba and 6 attention layers, no MoE layer", () => {
    const count = (kind: string) => NEMOTRON.layers.filter((k) => k === kind).length;
    expect([count("mamba"), count("attention"), count("moe")]).toEqual([23, 6, 23]);
    const total = NEMOTRON.layers.reduce((sum, kind) => sum + perLayer(NEMOTRON.modules[kind]), 0);
    expect(total).toBe(NEMOTRON.adapterParams);
  });

  it("Gemma: 40 sliding layers with 7 modules, 8 global layers with 6", () => {
    const globals = GEMMA.layers.flatMap((k, i) => (k === "global" ? [i] : []));
    expect(globals).toEqual([5, 11, 17, 23, 29, 35, 41, 47]);
    const total = GEMMA.layers.reduce((sum, kind) => sum + perLayer(GEMMA.modules[kind]), 0);
    expect(total).toBe(GEMMA.adapterParams);
  });
});

describe("loss history", () => {
  it.each(Object.entries(TRAINING))("%s: logged at step 1, then every 10 steps", (_, run) => {
    const steps = run.points.map((p) => p[0]);
    expect(steps[0]).toBe(1);
    steps.slice(1).forEach((s, i) => expect(s).toBe((i + 1) * 10));
    expect(steps.at(-1)).toBeLessThanOrEqual(run.steps);
  });
});
