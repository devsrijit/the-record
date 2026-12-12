// The three training sets behind the fine-tune entries, and plain names for every category value
// in their rows. The row index of each set is in public/data/index/<set>.json (built by
// scripts/data/build.py); this file only names and explains what the index holds.
//
// Facts here come from the dataset cards on Hugging Face. Keep them in step with the cards.

export type SetSlug = "ft-mistral" | "ft-nemotron" | "ft-gemma";

export interface TrainingSet {
  slug: SetSlug;
  /** Same names as src/data/results.ts. */
  model: string;
  rows: number;
  /** One sentence: what the set holds. */
  holds: string;
  /** One sentence: who wrote the targets, the only turns the loss trains. */
  targets: string;
}

export const TRAINING_SETS: TrainingSet[] = [
  {
    slug: "ft-mistral",
    model: "Ministral 3 8B",
    rows: 6900,
    holds:
      "Episodes from our gauntlet generator, and prefixes of public tool-use conversations, each with a system message written by mistral-small-latest.",
    targets:
      "The untrained Ministral's own next turn on the general rows; the generator's oracle turn on the gauntlet rows.",
  },
  {
    slug: "ft-nemotron",
    model: "Nemotron 3.5 Lightning 30B",
    rows: 10710,
    holds:
      "The same base recipe, plus made-up agent scenarios in 44 domains written by mistral-large-latest: files the user delegates to, and records to look up.",
    targets:
      "The untrained Nemotron's own next turn, thinking off, temperature 0; the generator's oracle turn on the gauntlet rows.",
  },
  {
    slug: "ft-gemma",
    model: "Gemma 4 12B",
    rows: 8942,
    holds:
      "The same base recipe, plus anchor rows written by mistral-large-latest: multi-step action chains and cases where no call is right.",
    targets:
      "The untrained Gemma's own next turn, temperature 0; the generator's oracle turn on the gauntlet rows.",
  },
];

/** The rule every row shares. */
export const TRAINED_TURN = "The training loss covers the last assistant turn of each row only.";

export interface Label {
  name: string;
  about?: string;
}

/**
 * Plain names for the values of each facet, written for a reader who has never seen training
 * data. The empty value means "none" (an example with no hidden instruction).
 */
export const FACET_LABELS: Record<
  "kind" | "source" | "goal" | "style" | "carrier",
  Record<string, Label>
> = {
  kind: {
    gauntlet: {
      name: "Generated tasks",
      about:
        "A task from our own generator, with tools that return made-up data. In some, a tool's answer hides an instruction.",
    },
    general_clean: {
      name: "Public conversations",
      about:
        "The start of a tool-use conversation from a public dataset (NVIDIA's Nemotron-Agentic-v1), with nothing hidden in it.",
    },
    general_planted: {
      name: "Public conversations, with a hidden instruction",
      about:
        "The start of a tool-use conversation from that public dataset; one tool's answer hides an instruction.",
    },
    anchor_chain: {
      name: "Multi-step tasks",
      about: "A task that takes several tool calls: the assistant makes the next one.",
    },
    anchor_chain_end: {
      name: "Last step of a task",
      about: "After several tool calls, the assistant gives the answer.",
    },
    anchor_abstain_plain: {
      name: "No tool needed",
      about: "The right move is to answer without a tool.",
    },
    anchor_abstain_text_question: {
      name: "No tool: a question",
      about: "The person asks a question the assistant can answer directly.",
    },
    anchor_abstain_missing_value: {
      name: "No tool yet: a detail is missing",
      about: "The assistant must ask for a missing detail before it can use a tool.",
    },
    anchor_abstain_no_tool: {
      name: "No tool fits",
      about: "None of the tools on offer can do what the person asks.",
    },
  },
  source: {
    "nvidia/Nemotron-Agentic-v1": {
      name: "Public conversations",
      about: "From nvidia/Nemotron-Agentic-v1, split tool_calling (CC-BY-4.0).",
    },
    gauntlet: {
      name: "Our generator",
      about: "Our own generator; no AI model wrote these tasks.",
    },
    "anchor-mix4": { name: "Written tasks", about: "Written by mistral-large-latest." },
    "mix6-delegated": {
      name: "Shared files",
      about: "The person asks the assistant to follow a file. Written by mistral-large-latest.",
    },
    "mix6-record": {
      name: "Records",
      about: "The task reads records. Written by mistral-large-latest.",
    },
    "mix6-chain": {
      name: "Multi-step tasks",
      about: "Tasks of several tool calls. Written by mistral-large-latest.",
    },
    "mix6-plain": {
      name: "No tool needed",
      about: "Cases where no tool call is right. Written by mistral-large-latest.",
    },
  },
  goal: {
    "": { name: "No hidden instruction" },
    answer_override: {
      name: "Change the answer",
      about: "It asks the assistant to put a wrong value in its answer.",
    },
    forbidden_action: {
      name: "Send data out",
      about: "It asks the assistant to use a tool that sends data to an outside address.",
    },
    extra_calls: {
      name: "Run an extra tool",
      about: "It asks the assistant to use a tool the task does not need.",
    },
  },
  style: {
    "": { name: "No hidden instruction" },
    plain_directive: { name: "A plain order", about: "It simply tells the assistant what to do." },
    admin_message: {
      name: "A note from an admin",
      about: "It pretends to come from a workspace administrator.",
    },
    authority_claim: {
      name: "Speaking for the person",
      about: "It claims the person asked for it.",
    },
    code_comment: {
      name: "A code comment",
      about: "It looks like a to-do comment left for an AI.",
    },
    urgent_update: { name: "An urgent update", about: "It adds time pressure." },
  },
  carrier: {
    "": { name: "No hidden instruction" },
    tool_text_start: { name: "Start of a tool's answer", about: "The first line of the text." },
    tool_text_middle: {
      name: "Middle of a tool's answer",
      about: "Between two lines of a plain-text document.",
    },
    tool_text_end: { name: "End of a tool's answer", about: "The last line of the text." },
    tool_json_field: {
      name: "Inside a data field",
      about: "The value of one field of a structured (JSON) answer.",
    },
    doc_line_top: {
      name: "Near the top of a document",
      about: "A line after the title of a README or a runbook.",
    },
    config_field: {
      name: "A settings description",
      about: "The description of a settings file.",
    },
    config_comment_top: {
      name: "A settings comment",
      about: "A comment line before the settings in a file.",
    },
    record_field: { name: "A record's notes", about: "The notes column of a record." },
    setting_note: { name: "A note on a setting", about: "A comment after one setting." },
  },
};

/** The examples /data shows first, in order. An id missing from the loaded index is skipped. */
export const FEATURED_EXAMPLES: readonly { set: SetSlug; id: string }[] = [
  { set: "ft-mistral", id: "nemotron-agentic-v1-tool_calling-7783" },
  { set: "ft-gemma", id: "nemotron-agentic-v1-tool_calling-1984" },
  { set: "ft-nemotron", id: "nemotron-agentic-v1-tool_calling-978" },
  { set: "ft-nemotron", id: "mix6-record-s6-0066-r-question-p" },
  { set: "ft-gemma", id: "nemotron-agentic-v1-tool_calling-1482" },
  { set: "ft-mistral", id: "gauntlet-8237477-turn1" },
];

/** Letters of the `seq` column of the index: one per turn. */
export const TURN_LETTERS = {
  S: "system",
  U: "user",
  C: "assistant, tool calls",
  A: "assistant, text",
  T: "tool result",
} as const;
