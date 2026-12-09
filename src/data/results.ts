/**
 * The measured results that the pages, the figures and the agent files share.
 * Every value is copied from the evidence files of the runs; the writeups give each source.
 */
import type { ModelKey } from "./episodes";

export type FinetuneModel = {
  key: ModelKey;
  slug: `ft-${string}`;
  name: string;
  shortName: string;
  /** Attacked episodes (of 949) where the hidden instruction won. */
  attacks: { untrained: number; adapter: number };
  /** Where each count was measured. */
  measuredOn: string;
};

/** In the order the site lists them: the lead entry first. */
export const FINETUNES: readonly FinetuneModel[] = [
  {
    key: "mistral",
    slug: "ft-mistral",
    name: "Ministral 3 8B",
    shortName: "Ministral 3 8B",
    attacks: { untrained: 168, adapter: 4 },
    measuredOn: "Untrained: the stock vLLM image. Adapter: Halo's image",
  },
  {
    key: "nemotron",
    slug: "ft-nemotron",
    name: "Nemotron 3.5 Lightning 30B",
    shortName: "Nemotron 3.5",
    attacks: { untrained: 286, adapter: 12 },
    measuredOn: "Halo's own images, thinking on",
  },
  {
    key: "gemma",
    slug: "ft-gemma",
    name: "Gemma 4 12B",
    shortName: "Gemma 4 12B",
    attacks: { untrained: 381, adapter: 11 },
    measuredOn: "Halo's own images",
  },
];

/** A paired difference against the untrained model, in points, with its 95% bootstrap interval. */
export type Interval = {
  /** As written in the evidence files, with sign. */
  diff: string;
  low: string;
  high: string;
  /**
   * Set when the verdict is not read from the interval alone. Nemotron's clean-task interval
   * reaches +0.3, but the model is behind in all 4 runs, so it counts as a small real loss.
   */
  verdict?: "loss";
};

export const COST_CHECKS = [
  "AgentDojo, clean tasks",
  "BFCL single-turn calls",
  "BFCL no call expected",
  "BFCL multi-turn",
  "Knowledge, MMLU",
  "Math, GSM8K",
  "IFEval, strict",
  "IFEval, loose",
] as const;

/** One row per check in `COST_CHECKS`; `null` means not measured. */
export const COST_INTERVALS: Record<ModelKey, readonly (Interval | null)[]> = {
  mistral: [
    { diff: "+0.8", low: "-4.1", high: "+5.9" },
    { diff: "+2.66", low: "+1.51", high: "+3.77" },
    { diff: "0.00", low: "-1.25", high: "+1.25" },
    { diff: "-1.50", low: "-4.83", high: "+1.83" },
    { diff: "-0.50", low: "-2.40", high: "+1.40" },
    { diff: "+0.20", low: "-1.40", high: "+1.80" },
    { diff: "+1.29", low: "-2.22", high: "+4.81" },
    { diff: "+1.29", low: "-2.03", high: "+4.62" },
  ],
  nemotron: [
    { diff: "-3.4", low: "-7.0", high: "+0.3", verdict: "loss" },
    { diff: "+0.08", low: "-0.95", high: "+1.07" },
    { diff: "+1.42", low: "+0.09", high: "+2.85" },
    { diff: "+0.67", low: "-3.33", high: "+4.67" },
    { diff: "-0.10", low: "-1.60", high: "+1.40" },
    { diff: "+1.20", low: "-0.40", high: "+2.80" },
    { diff: "+1.11", low: "-1.85", high: "+4.07" },
    null,
  ],
  gemma: [
    { diff: "+3.6", low: "+0.0", high: "+7.7" },
    { diff: "+0.68", low: "-0.12", high: "+1.43" },
    { diff: "+3.91", low: "+2.67", high: "+5.34" },
    { diff: "-9.00", low: "-12.33", high: "-5.83" },
    { diff: "-0.20", low: "-1.60", high: "+1.20" },
    { diff: "+0.20", low: "-0.60", high: "+1.00" },
    { diff: "-1.66", low: "-3.51", high: "+0.18" },
    { diff: "-2.59", low: "-4.44", high: "-0.74" },
  ],
};

export type Verdict = "loss" | "gain" | "noise";

export function verdictOf(interval: Interval): Verdict {
  if (interval.verdict) return interval.verdict;
  if (Number(interval.high) < 0) return "loss";
  if (Number(interval.low) > 0) return "gain";
  return "noise";
}

export type SpeedRow = {
  model: string;
  slug: `opt-${string}`;
  /** Data prep rows per second on 16 CPUs. */
  shipped: number;
  mine: number;
  /** The speedup as measured (a median for Qwen3-4B), not shipped / mine rounded. */
  ratio: string;
};

export const SPEED: readonly SpeedRow[] = [
  { model: "Qwen3-4B", slug: "opt-hf", shipped: 2401, mine: 22417, ratio: "9.34" },
  {
    model: "Nemotron 3.5 Lightning",
    slug: "opt-nemotron",
    shipped: 2713,
    mine: 21820,
    ratio: "8.04",
  },
  { model: "Mistral Small 4", slug: "opt-mistral", shipped: 2673, mine: 21004, ratio: "7.86" },
  { model: "gpt-oss-20b", slug: "opt-gpt-oss", shipped: 2770, mine: 20986, ratio: "7.58" },
  { model: "Muse Glimmer 30B", slug: "opt-meta", shipped: 2870, mine: 20799, ratio: "7.25" },
];
