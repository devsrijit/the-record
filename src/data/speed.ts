/**
 * Per-entry detail for the five speed entries, from each entry's evidence (the benchmark kit's
 * `compare.py measure` output, 16-CPU machines). The data prep figure of an entry is the median of
 * three independent jobs of 5 repeats; the rule was set before the second and third jobs ran.
 */
export type SpeedSlug = "opt-hf" | "opt-nemotron" | "opt-mistral" | "opt-gpt-oss" | "opt-meta";

export type SpeedDetail = {
  slug: SpeedSlug;
  model: string;
  /** Data prep speedup in each of the three jobs, in run order. */
  jobs: readonly [number, number, number];
  /** Text tokenization speedup, one job of 5 repeats. Not measured on the Qwen3-4B row. */
  tokenization: number | null;
};

export const SPEED_DETAIL: readonly SpeedDetail[] = [
  { slug: "opt-hf", model: "Qwen3-4B", jobs: [9.336, 9.602, 8.821], tokenization: null },
  {
    slug: "opt-nemotron",
    model: "Nemotron 3.5 Lightning",
    jobs: [8.042, 8.608, 7.85],
    tokenization: 6.93,
  },
  {
    slug: "opt-mistral",
    model: "Mistral Small 4",
    jobs: [7.857, 8.141, 7.421],
    tokenization: 5.54,
  },
  { slug: "opt-gpt-oss", model: "gpt-oss-20b", jobs: [7.577, 7.648, 7.483], tokenization: 6.33 },
  { slug: "opt-meta", model: "Muse Glimmer 30B", jobs: [7.246, 7.209, 8.774], tokenization: 5.09 },
];

/** opt-meta's track has a second model, measured the same way. */
export const MUSE_SPARK_OPEN = {
  model: "Muse Spark Open",
  jobs: [7.685, 7.583, 8.589],
  tokenization: 5.28,
} as const;

export const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/** The organizers' score for a speed entry: phase share p, phase speedup s. */
export const wholeRunGain = (p: number, s: number) => 1 / (1 - p + p / s);

/** Data prep's share of a full run: the author's estimate from the organizers' own example. */
export const PREP_SHARE = 0.007;
