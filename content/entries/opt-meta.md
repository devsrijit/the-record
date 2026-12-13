---
slug: opt-meta
kind: optimization
order: 8
title: I made Halo's data prep for Muse Glimmer 30B 7.25 times faster
summary: "My opt-hf data prep change on Muse Glimmer 30B's row: 2,870 to 20,799 rows per second on 16 CPUs, 7.25 times (median of 3 jobs), identical output. Muse Spark Open measured 7.68 times."
dek: data prep; one fast job, and why the median ignores it
model: Muse Glimmer 30B
baseModel: meta-models/Muse-Glimmer-30B
headline:
  to: 7.25×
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
| Data prep, rows per second (16 CPUs)                | 2,870      | 20,799 (7.25 times) |
| Text tokenization, speed against the base (16 CPUs) | 1.00       | 5.09 times          |

The output is identical to the base version's on every repeat of both measurements (the benchmark checks the digests of the batches).

I measured the data prep row in three independent jobs, 5 repeats each, and the entry takes the median - the three came out at 7.246, 7.209 & 8.774. I set that rule before running the second & third jobs, so I couldn't just keep the best one. The tokenization number is from one job with 5 repeats.

The track's other model, Muse Spark Open, measured 7.68 times on its data prep row (7.685, 7.583 & 8.589 in the three jobs) & 5.28 times on its tokenization row.

:::figure{name="median-opt-meta" title="Why the median"}
Three jobs, three ways to pick one number. For Muse Glimmer 30B the jobs gave 7.246, 7.209 & 8.774 times: the best job says 8.77, the mean 7.74 & the median 7.25. The entry reports the median. For Muse Spark Open (7.685, 7.583 & 8.589) the best is 8.59, the mean 7.95 & the median 7.68. One fast job moves the best & the mean, not the median.
:::

## Why it's a small gain overall

The organizers score a speed entry on the whole training run with `gain = 1 / (1 - p + p / s)`, where `p` is the share of the run that my phase takes & `s` is my speedup. Data prep is about 0.7% of a full run (that's my estimate from their own example). So 7.25 times on this phase works out to roughly 1.006 times end to end.

## The training step

My `opt-hf` entry also speeds up the training step itself, and that code is in this entry too, since it's the same branch. I have no number for it on this track though, so I'm not claiming anything for it here. Most of its training rows run on 2 to 8 GPUs. One of them (`muse-glimmer-30b-sft-lora-1gpu`) runs on a single GPU, but the 30B weights didn't fit on the disk I had left on that machine. I had one H200 for a few hours, and I only measured the training step on the Qwen3-4B rows that fit on it.

The optimizer & trainer changes aren't specific to one model, so I'd expect them to help here as well. I haven't measured it though, so that's just a guess for now.

## Limits

- It's a copy of my `opt-hf` entry on another row, not new work for this track.
- The measured gain is on data prep & tokenization only, which is about 0.7% of a full run by my estimate.
- No training-step number on this track's rows.
- I checked the fast encoder against the HuggingFace tokenizer with tests - there's no proof they always match. It has guards (probes at start-up, a both-ways check on a sample while it runs, a log line for every fallback) & a switch to turn it off (`HALO_GIGATOKEN_TEXT_ENCODE=0`).
- Everything was measured on one type of 16-CPU machine.

## Reproduce it

- Code: branch `opt-meta` of my Halo fork, `https://github.com/devsrijit/halo/tree/opt-meta`
- Data prep: `python scripts/benchmarks/reference/compare.py measure muse-glimmer-30b-data-processing-cpu16` (no GPU needed)
- Tokenization: `python scripts/benchmarks/reference/compare.py measure muse-glimmer-30b-tokenization-cpu16`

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
