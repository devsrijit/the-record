---
slug: opt-gpt-oss
kind: optimization
order: 7
title: I made Halo's data prep for gpt-oss-20b 7.58 times faster
summary: "My opt-hf data prep change on gpt-oss-20b's row: 2,770 to 20,986 rows per second on 16 CPUs, 7.58 times (median of 3 jobs), identical output. About 1.006 times for a whole run."
dek: data prep; its three jobs landed within 0.17 of each other
model: gpt-oss-20b
baseModel: openai/gpt-oss-20b
headline:
  to: 7.58×
  label: data prep throughput against Halo 1.3.0
published: "2026-12-13"
updated: "2026-12-13"
---

This is the same code as my `opt-hf` entry, measured on this track's model. The change isn't specific to one model, so I'm not going to pretend it's a separate piece of work - the full story (what I profiled, what I changed & why) is in the [`opt-hf` writeup](/opt-hf).

## What it does

Before Halo trains anything it turns raw text into packed rows of tokens. The base version does that in a few passes - tokenize everything, write that copy to disk, filter it, then pack it. Mine makes the same packed rows in one pass. For packed raw text you can tell which rows are kept before tokenizing, so my version only writes those & the filter pass over the tokenized copy doesn't run at all. Documents go through gigatoken (a Rust encoder that already ships in the Halo image) when every character in them is one where it's been checked to give the same tokens as the normal HuggingFace tokenizer - everything else goes to the HuggingFace one.

## What I measured

|                                                     | Halo 1.3.0 | With my changes     |
| --------------------------------------------------- | ---------- | ------------------- |
| Data prep, rows per second (16 CPUs)                | 2,770      | 20,986 (7.58 times) |
| Text tokenization, speed against the base (16 CPUs) | 1.00       | 6.33 times          |

The output is identical to the base version's on every repeat of both measurements (the benchmark checks the digests of the batches).

I measured the data prep row in three independent jobs, 5 repeats each, and the entry takes the median - the three came out at 7.577, 7.648 & 7.483. I set that rule before running the second & third jobs, so I couldn't just keep the best one. The tokenization number is from one job with 5 repeats.

:::figure{name="jobs-opt-gpt-oss" title="Three jobs per entry"}
Each speed entry's data prep number is the median of three independent jobs of 5 repeats. For gpt-oss-20b the jobs gave 7.577, 7.648 & 7.483 times, so the entry reports 7.58. That's 0.165 between the fastest & slowest job - the tightest of the five entries. The others: Qwen3-4B 9.336, 9.602 & 8.821 (median 9.34); Nemotron 3.5 Lightning 8.042, 8.608 & 7.850 (8.04); Mistral Small 4 7.857, 8.141 & 7.421 (7.86); Muse Glimmer 30B 7.246, 7.209 & 8.774 (7.25).
:::

## Why it's a small gain overall

The organizers score a speed entry on the whole training run with `gain = 1 / (1 - p + p / s)`, where `p` is the share of the run that my phase takes & `s` is my speedup. Data prep is about 0.7% of a full run (that's my estimate from their own example). So 7.58 times on this phase works out to roughly 1.006 times end to end.

## The training step

My `opt-hf` entry also speeds up the training step itself, and that code is in this entry too, since it's the same branch. I have no number for it on this track though, so I'm not claiming anything for it here. Its training rows (`gpt-oss-20b-sft-ep8`, `-ep2` & the rest) run on 2 to 8 GPUs. I had one H200 for a few hours, and I only measured the training step on the Qwen3-4B rows that fit on it.

The optimizer & trainer changes aren't specific to one model, so I'd expect them to help here as well. I haven't measured it though, so that's just a guess for now.

## Limits

- It's a copy of my `opt-hf` entry on another row, not new work for this track.
- The measured gain is on data prep & tokenization only, which is about 0.7% of a full run by my estimate.
- No training-step number on this track's rows.
- I checked the fast encoder against the HuggingFace tokenizer with tests - there's no proof they always match. It has guards (probes at start-up, a both-ways check on a sample while it runs, a log line for every fallback) & a switch to turn it off (`HALO_GIGATOKEN_TEXT_ENCODE=0`).
- Everything was measured on one type of 16-CPU machine.

## Reproduce it

- Code: branch `opt-gpt-oss` of my Halo fork, `https://github.com/devsrijit/halo/tree/opt-gpt-oss`
- Data prep: `python scripts/benchmarks/reference/compare.py measure gpt-oss-20b-data-processing-cpu16` (no GPU needed)
- Tokenization: `python scripts/benchmarks/reference/compare.py measure gpt-oss-20b-tokenization-cpu16`

## What I used from others

| Material        | Use                                                                | Licence      |
| --------------- | ------------------------------------------------------------------ | ------------ |
| Halo 1.3.0      | The framework I changed                                            | Halo License |
| gigatoken 0.9.0 | Rust BPE encoder, already in the Halo image as an optional backend | MIT          |

## Platforms used

| Platform     | What I used it for                                      |
| ------------ | ------------------------------------------------------- |
| Hugging Face | CPU jobs for the measurements, storage                  |
| Modal        | Profiles & early measurement jobs                       |
| Lovable      | Hosts this site & its agent helped me build parts of it |
| Claude Code  | The coding agents I orchestrated                        |

Same as my other entries, I built this the way I think software gets built now - one person leading a team of coding agents on a bigger problem than I'd normally take on alone.

Team lead: @devsrijit
