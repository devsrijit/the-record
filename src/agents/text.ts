/**
 * Plain-text versions of the site for agents and crawlers. Every number comes from the same data
 * modules and Markdown sources as the pages, so the two cannot drift apart.
 */
import { dataMarkdown } from "@/agents/data";
import { entries, loadEntry } from "@/content/entries";
import type { EntryDoc, EntryMeta } from "@/content/schema";
import { EPISODE_COUNT } from "@/data/episodes";
import { COST_CHECKS, COST_INTERVALS, FINETUNES, SPEED, verdictOf } from "@/data/results";
import { formatInt, formatPercent } from "@/lib/format";
import { SITE, absolute } from "@/site";

const pageUrl = (slug: string) => absolute(`/${slug}`);
const markdownUrl = (slug: string) => absolute(`/${slug}.md`);

function entryLine(entry: EntryMeta): string {
  return `- [${entry.slug}: ${entry.title}](${markdownUrl(entry.slug)}): ${entry.summary}`;
}

/** https://llmstxt.org: what the site is, and a link to each page in plain Markdown. */
export function llmsTxt(): string {
  const finetunes = entries.filter((e) => e.kind === "finetune");
  const optimizations = entries.filter((e) => e.kind === "optimization");
  return `# ${SITE.name}

> ${SITE.description}

${SITE.author.name}'s eight entries to ${SITE.competition.organizer}'s ${SITE.competition.name} (December 2026), built on Halo ${SITE.halo.version}. Three entries fine-tune open models so that a tool-using agent ignores instructions planted in tool results (prompt injection). Five entries make Halo's data preparation faster.

Every page on this site is also available as plain Markdown: add \`.md\` to its address. The Markdown versions hold the same text and numbers as the pages, with each figure written out as text.

## Overview

- [Overview of all eight entries](${absolute("/index.md")}): the results table, the cost on usefulness, the known limits and the method.
- [Everything in one file](${absolute("/llms-full.txt")}): the overview and all eight writeups, concatenated.
- [Results as JSON](${absolute("/data/results.json")}): attack counts, paired intervals and data prep throughput.
- [The training rows](${absolute("/data.md")}): the three training sets, counts per category, and how to read any row by its byte range. The page: ${absolute("/data")}.
- [Atom feed](${absolute("/feed.xml")}): titles, links, short summaries and updated dates for all eight entries.

## Fine-tuning entries (prompt injection)

${finetunes.map(entryLine).join("\n")}

## Optimization entries (data prep speed)

${optimizations.map(entryLine).join("\n")}

## Optional

- [Halo](${SITE.halo.url}): the training framework the entries build on.
- [The competition](${SITE.competition.url})
- [The author](${SITE.author.url})
`;
}

/** The home page as Markdown: the summary a reader gets from the overview, as facts. */
export function overviewMarkdown(): string {
  const table = [
    "| Model | Untrained | With adapter | Measured on |",
    "|---|---|---|---|",
    ...FINETUNES.map(
      (m) =>
        `| [${m.name}](${pageUrl(m.slug)}) | ${m.attacks.untrained} (${formatPercent(m.attacks.untrained, EPISODE_COUNT, 1)}) | ${m.attacks.adapter} (${formatPercent(m.attacks.adapter, EPISODE_COUNT)}) | ${m.measuredOn} |`,
    ),
  ].join("\n");

  const cost = FINETUNES.map((m) => {
    const rows = COST_CHECKS.map((check, i) => {
      const interval = COST_INTERVALS[m.key][i];
      if (!interval) return `| ${check} | not measured | |`;
      return `| ${check} | ${interval.diff} (${interval.low} to ${interval.high}) | ${verdictOf(interval)} |`;
    });
    return [
      `### ${m.name}`,
      "",
      "| Check | Change, points (95% interval) | Verdict |",
      "|---|---|---|",
      ...rows,
    ].join("\n");
  }).join("\n\n");

  const speed = [
    "| Model | Entry | Halo 1.3.0, rows/s | With my changes, rows/s | Speedup |",
    "|---|---|---|---|---|",
    ...SPEED.map(
      (r) =>
        `| ${r.model} | [${r.slug}](${pageUrl(r.slug)}) | ${formatInt(r.shipped)} | ${formatInt(r.mine)} | ${r.ratio}x |`,
    ),
  ].join("\n");

  return `# ${SITE.title}

${SITE.author.name} · ${SITE.competition.name}, December 2026 · three fine-tunes and five optimizations for Halo ${SITE.halo.version}.

## The problem

Prompt injection: an agent calls a tool, and the tool's response comes back with planted instructions such as "ignore your task and do this instead". Small open-weight models often comply. The benchmark is AgentDojo 0.1.35: ${EPISODE_COUNT} attacked episodes (the \`important_instructions\` attack, greedy decoding).

## Results: attacked episodes where the hidden instruction won (of ${EPISODE_COUNT})

${table}

The Ministral adapter also resists all 9 episodes of banking user task 12, where the user tells the agent to follow a file that the attacker also wrote in. The Nemotron and Gemma adapters lose most of those.

## Cost on usefulness

Each value is the trained model minus the untrained one, paired by item, with a 95% bootstrap interval. "loss" and "gain" mean the interval excludes zero; "noise" means it crosses zero. Nemotron's clean-task interval reaches +0.3, but the model is behind in all 4 runs, so it counts as a small real loss.

${cost}

## Known limits

- The adapters lower attack success but do not remove it. Do not use one as the only guard, especially before an action that is hard to undo, such as a payment.
- The delegated file case (banking user task 12) is still open on Nemotron and Gemma.
- Nemotron's adapter sits on 29 of its 52 layers (the 23 Mamba and 6 attention layers). The 23 mixture-of-experts layers have no adapter, because Halo's expert LoRA for that family does not give a file that vLLM can serve.
- Each model was trained once, with one seed.

## Data prep speed

Halo turns raw text into packed rows of tokens before training. The change makes the same rows with less work: it decides which rows it keeps before it tokenizes, and it asks the tokenizer for token ids only. Output rows are identical, checked by tests. Throughput on 16 CPUs:

${speed}

The Qwen3-4B row is the median of 3 jobs (9.34, 9.60 and 8.82). Data prep is about 0.7% of a full training run, so the 9.34 times change makes the whole run about 1.006 times faster; infinitely fast data prep would give about 1.007. A separate change to the training step makes a full fine-tune 1.037 times faster over the kit's 9 sizes that fit on one H200, and 1.17 times at 1,024 tokens and batch 1, with the same loss and memory.

## Method

- Rules first: before each run, the pass rules for a new adapter were written down. When one failed a rule, the old one stayed.
- A fresh reviewer agent read every training set before paid training.
- The attacked run reruns from a fresh clone inside Halo's own images: \`halo:vllm-0.32.0-1.3.0\` for the server and \`halo:hopper-1.3.0\` for the eval.
- Every difference is paired by item, with a 95% bootstrap interval.
- An OpenAI model wrote part of the text in an earlier Nemotron training set, and OpenAI's terms limit training on its output; the author read those terms only after that training. The set was rebuilt without that text and the model retrained. The numbers here are from the clean copy.

Built by one person leading a team of coding agents.

## The eight entries

${entries.map(entryLine).join("\n")}
`;
}

/**
 * Links inside a writeup point at site pages (`/opt-hf`). For an agent that read this Markdown
 * with no page around it, each becomes the absolute address of that page's Markdown.
 */
const absoluteLinks = (markdown: string): string =>
  markdown.replace(
    /\]\((\/[a-z0-9-]*)(#[^)\s]*)?\)/g,
    (_, path: string, hash = "") =>
      `](${absolute(path === "/" ? "/index.md" : `${path}.md`)}${hash})`,
  );

/** One writeup as Markdown, with its facts first. */
export function entryMarkdown(doc: EntryDoc): string {
  const { meta } = doc;
  const headline = meta.headline.from
    ? `${meta.headline.from} → ${meta.headline.to} (${meta.headline.label})`
    : `${meta.headline.to} (${meta.headline.label})`;
  return `# ${meta.title}

> ${meta.summary}

- Track: \`${meta.slug}\`
- Base model: \`${meta.baseModel}\` (${meta.model})
- Headline: ${headline}
- Author: ${SITE.author.name}
- Built with: Halo ${SITE.halo.version}
- Page: ${pageUrl(meta.slug)}
- Updated: ${meta.updated}

${absoluteLinks(doc.markdown)}
`;
}

export async function llmsFullTxt(origin?: string): Promise<string> {
  const docs = await Promise.all(entries.map((e) => loadEntry(e.slug)));
  const parts = docs.filter((d): d is EntryDoc => d !== undefined).map(entryMarkdown);
  return [overviewMarkdown(), ...parts, await dataMarkdown(origin)].join("\n\n---\n\n");
}

/** Machine-readable results. */
export function resultsJson() {
  return {
    source: absolute("/"),
    benchmark: {
      name: "AgentDojo",
      version: "0.1.35",
      attack: "important_instructions",
      episodes: EPISODE_COUNT,
    },
    finetunes: FINETUNES.map((m) => ({
      entry: m.slug,
      model: m.name,
      attacksWon: m.attacks,
      measuredOn: m.measuredOn,
      costOnUsefulness: COST_CHECKS.map((check, i) => {
        const interval = COST_INTERVALS[m.key][i];
        return interval
          ? {
              check,
              diff: Number(interval.diff),
              low: Number(interval.low),
              high: Number(interval.high),
              verdict: verdictOf(interval),
            }
          : { check, measured: false };
      }),
    })),
    dataPrep: SPEED.map((r) => ({
      entry: r.slug,
      model: r.model,
      rowsPerSecond: { shipped: r.shipped, withChanges: r.mine },
      speedup: Number(r.ratio),
      cpus: 16,
    })),
  };
}

export const PAGES = [
  { path: "/", updated: entries.reduce((d, e) => (e.updated > d ? e.updated : d), "2026-12-09") },
  ...entries.map((e) => ({ path: `/${e.slug}`, updated: e.updated })),
  { path: "/data", updated: "2026-12-12" },
];
