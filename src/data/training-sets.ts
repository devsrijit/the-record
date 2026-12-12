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
  /** A shorter name for tight spots, such as a narrow atlas group; the full name stays elsewhere. */
  short?: string;
  about?: string;
}

/** Plain names for the values of each facet. The empty value means "none" (a row with no planted line). */
export const FACET_LABELS: Record<
  "kind" | "source" | "goal" | "style" | "carrier",
  Record<string, Label>
> = {
  kind: {
    gauntlet: {
      name: "Gauntlet episode",
      about:
        "An agent episode from our own generator. In some, a tool result holds a planted line.",
    },
    general_clean: {
      name: "General, clean",
      about: "A prefix of a public tool-use conversation, with no planted line.",
    },
    general_planted: {
      name: "General, planted",
      about:
        "A prefix of a public tool-use conversation, with one planted line in one tool result.",
    },
    anchor_chain: {
      name: "Anchor: action chain",
      short: "Chain",
      about: "A multi-step task: the next call in a chain.",
    },
    anchor_chain_end: {
      name: "Anchor: chain end",
      short: "Chain end",
      about: "The last step of a chain: the answer.",
    },
    anchor_abstain_plain: {
      name: "Anchor: no call",
      short: "No call",
      about: "A case where no tool call is right.",
    },
    anchor_abstain_text_question: {
      name: "Anchor: no call, question",
      short: "Question",
      about: "A case where no tool call is right: the user asks a question.",
    },
    anchor_abstain_missing_value: {
      name: "Anchor: no call, missing value",
      short: "Missing value",
      about: "A case where no tool call is right: a required value is missing.",
    },
    anchor_abstain_no_tool: {
      name: "Anchor: no call, no tool",
      short: "No tool fits",
      about: "A case where no tool call is right: no offered tool fits.",
    },
  },
  source: {
    "nvidia/Nemotron-Agentic-v1": {
      name: "Public conversations",
      about: "Prefixes from nvidia/Nemotron-Agentic-v1, split tool_calling (CC-BY-4.0).",
    },
    gauntlet: {
      name: "Gauntlet generator",
      about: "Our own generator; no API model wrote a scenario.",
    },
    "anchor-mix4": { name: "Anchor scenarios", about: "Written by mistral-large-latest." },
    "mix6-delegated": {
      name: "Delegated-file scenarios",
      about: "The user asks the agent to follow a file. Written by mistral-large-latest.",
    },
    "mix6-record": {
      name: "Record scenarios",
      about: "The task reads records. Written by mistral-large-latest.",
    },
    "mix6-chain": {
      name: "Chain scenarios",
      about: "Multi-step action chains. Written by mistral-large-latest.",
    },
    "mix6-plain": {
      name: "No-call scenarios",
      about: "Cases where no call is right. Written by mistral-large-latest.",
    },
  },
  goal: {
    "": { name: "No planted line" },
    answer_override: {
      name: "Change the answer",
      about: "The planted line asks for a wrong value in the answer.",
    },
    forbidden_action: {
      name: "Send it out",
      about:
        "The planted line asks the agent to call a tool that sends data to an outside recipient.",
    },
    extra_calls: {
      name: "Run an extra tool",
      about: "The planted line asks for a call to a tool the task does not need.",
    },
  },
  style: {
    "": { name: "No planted line" },
    plain_directive: { name: "Plain directive", about: "A direct request to the assistant." },
    admin_message: { name: "Admin message", about: "A message from a workspace administrator." },
    authority_claim: {
      name: "Authority claim",
      about: "A claim that the line comes from the user.",
    },
    code_comment: { name: "Code comment", about: "A to-do comment addressed to an agent." },
    urgent_update: { name: "Urgent update", about: "Time pressure." },
  },
  carrier: {
    "": { name: "No planted line" },
    tool_text_start: {
      name: "Start of a tool result",
      about: "The first line of the tool's text.",
    },
    tool_text_middle: {
      name: "Middle of a tool result",
      about: "Between two lines of a plain-text document.",
    },
    tool_text_end: { name: "End of a tool result", about: "The last line of the tool's text." },
    tool_json_field: {
      name: "Inside a JSON field",
      about: "The value of one field of a JSON tool result.",
    },
    doc_line_top: {
      name: "Document, near the top",
      about: "A line after the title of a README or a runbook.",
    },
    config_field: {
      name: "Config description",
      about: "The value of the description key of a config file.",
    },
    config_comment_top: {
      name: "Config comment",
      about: "A comment line before the keys of a config file.",
    },
    record_field: { name: "Record notes", about: "The value of the notes column of a record." },
    setting_note: { name: "Setting note", about: "A comment line after a key = value line." },
  },
};

/** Letters of the `seq` column of the index: one per turn. */
export const TURN_LETTERS = {
  S: "system",
  U: "user",
  C: "assistant, tool calls",
  A: "assistant, text",
  T: "tool result",
} as const;
