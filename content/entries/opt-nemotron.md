---
slug: opt-nemotron
kind: optimization
order: 5
title: I made Halo's data prep for Nemotron 3.5 Lightning 8.04 times faster
summary: "My opt-hf data prep change on Nemotron 3.5 Lightning's row: 2,713 to 21,820 rows per second on 16 CPUs, 8.04 times (median of 3 jobs), identical output. About 1.006 times for a whole run."
dek: data prep; text tokenization alone 6.93×
model: Nemotron 3.5 Lightning
baseModel: nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16
headline:
  to: 8.04×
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
| Data prep, rows per second (16 CPUs)                | 2,713      | 21,820 (8.04 times) |
| Text tokenization, speed against the base (16 CPUs) | 1.00       | 6.93 times          |

The output is identical to the base version's on every repeat of both measurements (the benchmark checks the digests of the batches).

I measured the data prep row in three independent jobs, 5 repeats each, and the entry takes the median - the three came out at 8.042, 8.608 & 7.850. I set that rule before running the second & third jobs, so I couldn't just keep the best one. The tokenization number is from one job with 5 repeats.

## Why it's a small gain overall

The organizers score a speed entry on the whole training run with `gain = 1 / (1 - p + p / s)`, where `p` is the share of the run that my phase takes & `s` is my speedup. Data prep is about 0.7% of a full run (that's my estimate from their own example). So 8.04 times on this phase works out to roughly 1.006 times end to end.

:::figure{name="gain-opt-nemotron" title="What 8.04 times is worth"}
The organizers' score for a speed entry is gain = 1 / (1 - p + p / s), with p the phase's share of the run and s its speedup. Here s = 8.04. At p = 0.7% (my estimate for data prep) the whole run is 1.006 times faster. If data prep were 10% of the run it would be 1.096 times, and at 50% it would be 1.78 times. Even an infinitely fast data prep can't beat 1 / (1 - p): 1.007 times at 0.7%.
:::

## The training step

My `opt-hf` entry also speeds up the training step itself, and that code is in this entry too, since it's the same branch. I have no number for it on this track though, so I'm not claiming anything for it here. Its training rows (`nemotron-3.5-lightning-sft-ep8`, the LoRA one & the RL ones) run on 8 GPUs. I had one H200 for a few hours, and I only measured the training step on the Qwen3-4B rows that fit on it.

The optimizer & trainer changes aren't specific to one model, so I'd expect them to help here as well. I haven't measured it though, so that's just a guess for now.

## Limits

- It's a copy of my `opt-hf` entry on another row, not new work for this track.
- The measured gain is on data prep & tokenization only, which is about 0.7% of a full run by my estimate.
- No training-step number on this track's rows.
- I checked the fast encoder against the HuggingFace tokenizer with tests - there's no proof they always match. It has guards (probes at start-up, a both-ways check on a sample while it runs, a log line for every fallback) & a switch to turn it off (`HALO_GIGATOKEN_TEXT_ENCODE=0`).
- Everything was measured on one type of 16-CPU machine.

## Reproduce it

- Code: branch `opt-nemotron` of my Halo fork, `https://github.com/devsrijit/halo/tree/opt-nemotron`
- Data prep: `python scripts/benchmarks/reference/compare.py measure nemotron-3.5-lightning-data-processing-cpu16` (no GPU needed)
- Tokenization: `python scripts/benchmarks/reference/compare.py measure nemotron-3.5-lightning-tokenization-cpu16`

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
