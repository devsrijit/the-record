/**
 * Layer layouts and adapter facts for the three fine-tunes.
 *
 * Sources: each base model's config.json at the adapter's pinned revision (layer types, sizes),
 * the adapter's adapter_config.json and safetensors header (which modules carry LoRA, and their
 * shapes), and the training log (parameter counts, train_s). Collected 2026-12-09.
 */
import type { ModelKey } from "./episodes";

/** LoRA parameters of one module at rank r: A is in×r, B is r×out. */
export const loraParams = (inDim: number, outDim: number, rank = 64) => rank * (inDim + outDim);

export type Module = { name: string; in: number; out: number };

// ---------- Ministral 3 8B: 34 identical layers ----------

const M_HIDDEN = 4096;
const M_KV = 1024; // 8 KV heads × head size 128
const M_FFN = 14336;

export const MINISTRAL = {
  layers: 34,
  hidden: M_HIDDEN,
  modules: [
    { name: "q_proj", in: M_HIDDEN, out: M_HIDDEN },
    { name: "k_proj", in: M_HIDDEN, out: M_KV },
    { name: "v_proj", in: M_HIDDEN, out: M_KV },
    { name: "o_proj", in: M_HIDDEN, out: M_HIDDEN },
    { name: "gate_proj", in: M_HIDDEN, out: M_FFN },
    { name: "up_proj", in: M_HIDDEN, out: M_FFN },
    { name: "down_proj", in: M_FFN, out: M_HIDDEN },
  ] satisfies Module[],
  /** All 34 layers × 7 modules, from the safetensors header. */
  adapterParams: 178_257_920,
  share: "1.96%",
} as const;

// ---------- Nemotron 3.5 Lightning: 52 layers of three kinds ----------

export type NemotronKind = "mamba" | "moe" | "attention";

/** config.json `layers_block_type`, index 0 to 51. M = Mamba-2, E = MoE, A = attention. */
const N_PATTERN = "MEMEMAEMEMEMAEMEMEMAEMEMEMAEMEMEMAEMEMEMEMAEMEMEMEME";
const N_KIND = { M: "mamba", E: "moe", A: "attention" } as const;

const N_HIDDEN = 2688;

export const NEMOTRON = {
  layers: [...N_PATTERN].map((c) => N_KIND[c as keyof typeof N_KIND]),
  hidden: N_HIDDEN,
  modules: {
    mamba: [
      { name: "in_proj", in: N_HIDDEN, out: 10304 },
      { name: "out_proj", in: 4096, out: N_HIDDEN },
    ],
    attention: [
      { name: "q_proj", in: N_HIDDEN, out: 4096 },
      { name: "k_proj", in: N_HIDDEN, out: 256 },
      { name: "v_proj", in: N_HIDDEN, out: 256 },
      { name: "o_proj", in: 4096, out: N_HIDDEN },
    ],
    moe: [],
  } satisfies Record<NemotronKind, Module[]>,
  /** What a MoE layer holds, none of it with an adapter. */
  experts: { routed: 128, active: 6, shared: 1 },
  adapterParams: 36_581_376,
  share: "0.12%",
} as const;

// ---------- Gemma 4 12B: five sliding-window layers, then one global ----------

export type GemmaKind = "sliding" | "global";

const G_HIDDEN = 3840;
const G_FFN = 15360;

export const GEMMA = {
  /** config.json `layer_types`: 5 sliding, 1 full, eight times. */
  layers: Array.from({ length: 48 }, (_, i): GemmaKind => (i % 6 === 5 ? "global" : "sliding")),
  window: 1024,
  context: 262_144,
  modules: {
    sliding: [
      { name: "q_proj", in: G_HIDDEN, out: 4096 },
      { name: "k_proj", in: G_HIDDEN, out: 2048 },
      { name: "v_proj", in: G_HIDDEN, out: 2048 },
      { name: "o_proj", in: 4096, out: G_HIDDEN },
      { name: "gate_proj", in: G_HIDDEN, out: G_FFN },
      { name: "up_proj", in: G_HIDDEN, out: G_FFN },
      { name: "down_proj", in: G_FFN, out: G_HIDDEN },
    ],
    // One KV head of size 512, and the key doubles as the value: there is no v_proj to adapt.
    global: [
      { name: "q_proj", in: G_HIDDEN, out: 8192 },
      { name: "k_proj", in: G_HIDDEN, out: 512 },
      { name: "o_proj", in: 8192, out: G_HIDDEN },
      { name: "gate_proj", in: G_HIDDEN, out: G_FFN },
      { name: "up_proj", in: G_HIDDEN, out: G_FFN },
      { name: "down_proj", in: G_FFN, out: G_HIDDEN },
    ],
  } satisfies Record<GemmaKind, Module[]>,
  adapterParams: 262_275_072,
  share: "2.15%",
} as const;

// ---------- the training runs ----------

/** `train_s` from each run's TRIAL RESULT line: time in the training loop, one H200. */
export const RUNS: Record<ModelKey, { rows: number; steps: number; trainSeconds: number }> = {
  mistral: { rows: 6900, steps: 652, trainSeconds: 2364.3 },
  nemotron: { rows: 10710, steps: 1424, trainSeconds: 4260.5 },
  gemma: { rows: 8942, steps: 732, trainSeconds: 7326.2 },
};
