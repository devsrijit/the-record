---
slug: opt-hf
kind: optimization
order: 4
title: I made Halo's data prep 9 times faster & sped up its training step too
summary: Halo's data prep is 9.34 times faster on the Qwen3-4B row (median of 3 jobs, identical output) & a full fine-tune step is 1.037 times faster on one H200. Data prep is about 0.7% of a run, by my estimate.
dek: data prep, plus a 1.037× faster training step
model: Qwen3-4B
baseModel: Qwen/Qwen3-4B-Instruct-2507
headline:
  to: 9.34×
  label: data prep throughput against Halo 1.3.0
published: "2026-12-13"
updated: "2026-12-13"
---

I'm a product engineer, not an ML engineer. I'm not going to beat the people who wrote Halo's kernels at the math, so I looked for the slowness I know from product work - mostly work that gets done twice or loaded & never used.

There are two results in this entry.

- _Data preparation is 9.34 times faster_ on the Qwen3-4B row (1 CPU machine, 16 cores), with identical output rows.
- _The training step is a bit faster too_ - 1.037 times for a full fine-tune over the benchmark's sizes on one H200 (that's the kit's own summary, a geometric mean over the 9 sizes that fit, 3 repeats). It's 1.17 times at 1,024 tokens & batch 1, and close to nothing at the big batches - 1.012 at 1,024 x 16, inside noise at the rest. Same loss, same memory & the same gradient norm on the first step.

The 9.34 is the bigger number, though honestly it's the less useful one, since data prep is only about 0.7% of a full run by my estimate.

|                                                                     | Halo 1.3.0 | With my changes                       |
| ------------------------------------------------------------------- | ---------- | ------------------------------------- |
| Data prep, rows per second (16 CPUs)                                | 2,401      | 22,417 (9.34 times, median of 3 jobs) |
| Full fine-tune, tokens/s, geometric mean over the 9 sizes that fit  | 15,299     | 15,872 (1.037 times)                  |
| Full fine-tune, tokens/s at 1,024 x 1                               | 6,980      | 8,157 (1.17 times)                    |
| Full fine-tune, tokens/s at 1,024 x 16                              | 20,998     | 21,245 (1.012 times)                  |
| Full fine-tune, tokens/s at 2,048 x 1                               | 13,175     | 14,702 (1.12 times)                   |
| Full fine-tune, tokens/s at 4,096 x 1                               | 16,565     | 17,168 (1.04 times)                   |
| Full fine-tune, tokens/s at 8,192 x 1                               | 15,982     | 16,269 (1.02 times)                   |
| Full fine-tune at 16,384 x 1 & at the largest batch for 2k, 4k & 8k |            | 1.00 (inside noise)                   |
| LoRA, tokens/s at 1,024 x 1                                         | 2,659      | 3,164 (1.19 times)                    |
| LoRA, tokens/s at 2,048 x 1                                         | 5,228      | 6,259 (1.20 times)                    |
| LoRA, tokens/s at 4,096 x 1                                         | 10,471     | 12,319 (1.18 times)                   |
| LoRA, tokens/s at 8,192 x 1                                         | 11,895     | 12,244 (1.03 times)                   |
| LoRA at the largest batch for 1k, 2k & 4k                           |            | 1.00 to 1.01                          |
| LoRA at 8,192 x 8, 16k & 32k                                        |            | not measured (my run ran out of time) |
| Seconds before the first training step                              | 24.7       | 20.7                                  |

## Part 1: data preparation

Before Halo trains anything it turns raw text into packed rows of tokens. In the base version that happens in a few passes - tokenize everything, write that copy to disk, filter it, then pack it.

My version makes the same rows with less work.

- It works out which rows it's going to keep before it tokenizes, so the filter pass over the tokenized copy doesn't run at all.
- It asks the tokenizer for token ids only & skips everything else the tokenizer can return.
- One pool of workers tokenizes & packs in a single pass, and no tokenized copy goes to disk.
- Most documents go through gigatoken, which is a Rust encoder that already ships in the Halo image. A document only takes that path when every character in it is one where the two encoders are known to agree, and everything else goes to the normal HuggingFace tokenizer (that's 0.47% of the sample).

:::figure{name="prep-pipeline" title="Data prep, step by step"}
Halo 1.3.0 prepares data in four passes: it tokenizes every document, writes that tokenized copy to disk, filters the copy, then packs it into training rows. The changed version decides which rows to keep from the raw text first, then tokenizes only those (token ids only) & packs them in the same pass, with one pool of workers. There's no tokenized copy on disk & no filter pass. Most documents go through gigatoken, a Rust encoder already in the Halo image; 0.47% of the sample fell back to the HuggingFace tokenizer. On the Qwen3-4B row that's 2,401 rows per second before & 22,417 after (9.34 times, median of 3 jobs), with identical output rows.
:::

:::figure{name="speed" title="The five entries' data prep rows"}
Rows per second on 16 CPUs, Halo 1.3.0 against the changed version, median of 3 jobs each: Qwen3-4B 2,401 against 22,417 (9.34 times), Nemotron 3.5 Lightning 2,713 against 21,820 (8.04), Mistral Small 4 2,673 against 21,004 (7.86), gpt-oss-20b 2,770 against 20,986 (7.58), Muse Glimmer 30B 2,870 against 20,799 (7.25).
:::

The fast encoder was the part that scared me, since a tokenizer that's fast & slightly wrong would quietly break every run after it. So it has guards - probes at start-up, a both-ways check on a sample of documents while it runs, a log line for every fallback & a switch to turn it off (`HALO_GIGATOKEN_TEXT_ENCODE=0`).

### Why the number is 9.34 and not 10.85

My first official measurement of the main row was 10.85 times. That felt awesome, and it gave me the confidence to pursue the opt track. At one point I even wanted to make opt my primary entry. Then I added a second change, and the entry has to report numbers of the exact code it submits, so I measured again. That job landed on a machine where plain Halo ran faster, and the ratio read 9.34.

I could've just measured again until a bigger number showed up - that would be me picking the number I liked, though, and anyone who reruns it would see through that. Medians make much more sense when it comes to benchmark data like this. So I set a rule before running anything else - three independent jobs, and the entry takes the median. They came out at 9.336, 9.602 and 8.821, so the number in this entry is 9.34.

This wasn't the first time my numbers moved either - early on the benchmark kit got stricter & every speed number I had was reset. I didn't feel too bummed out about it, because if the other participants are measuring properly, they would've re-measured their numbers too. Either way, we went with the median, not the best number we saw.

### Why it barely matters

The organizers score a speed entry on the whole training run, not on one phase of it. The formula is `gain = 1 / (1 - p + p / s)`, where `p` is the share of the run that my phase takes & `s` is my speedup.

Data preparation is about 0.7% of a full run (that's my estimate from the organizers' own example). So in summary, even if I made it infinitely fast, the whole run only gets about 1.007 times faster. So honestly, I'd spent days on a part of the run that takes under 1% of the time.

Honestly - it is what it is. A number as big as "10 times" on the whole run would be a complete joke & totally unbelievable, unless I rewrote almost every single library in a faster low-level language built for speed. It did teach me to measure where the time goes before picking what to speed up, though.

## Part 2: the training step

This time I profiled first - I got one H200 from the Brev credits & ran the two Qwen3-4B training rows with a profiler attached, before touching any code.

Here's what the profile showed.

- _Start-up was mostly Python imports._ About 25 seconds went by before the first step, and a big part of it was libraries getting loaded that the run never used - two experiment loggers, for example, were imported at the top of a file that only needs one of them, and only if you turn it on.
- _At the small sizes the GPU was mostly waiting on fixed costs._ A LoRA step took the same time at 1,024 tokens as at 4,096. At 1,024 tokens the GPU was only busy for 85 ms of a 377 ms step.
- _The optimizer launched one GPU kernel per tensor_ on H100 & H200 - about 500 launches every step for LoRA, each one building its own small tables first. On the newer B200 & B300 cards Halo already groups them into one launch.
- _PEFT's LoRA layer did a lot of bookkeeping_ for cases that a plain single-adapter run never hits.

Here's what I changed.

- The two loggers get imported only in the branch that uses them. That's about 4 seconds off every launch.
- The trainer keeps its lists of modules & parameters between steps, where before it walked the whole model again on every step.
- Gradient clipping on one GPU hands its scale to the optimizer, so the gradients don't get rewritten in a separate pass.
- A LoRA layer with one plain adapter gets a short forward that runs the same math without the bookkeeping.
- The optimizer builds its tables once per step, and on H100 & H200 it now uses the same grouped launch that B200 & B300 already had.

None of these change what the model learns. On every measured point the benchmark's checks pass (same batches, same first-step loss, loss inside the band), peak memory is identical & the gradient norm of the first step is identical.

### What I found and couldn't use

The biggest cost in the LoRA row turned out to be something I can't fix cleanly. The benchmark config turns on gradient checkpointing, which is a memory saver that makes every step run the forward pass twice. At these sizes the GPU has plenty of memory left (9 GiB used of 141), so that second pass is about a quarter of the step for nothing.

Halo already has an option that checkpoints only when memory needs it, but it refuses the benchmark's rows because of how they're stamped. I could've added my own rule to get around that, but I didn't, since a wrong memory guess at a large batch would crash the run, and it would also change what an explicit setting of the benchmark does. I measured it once to see what's there (1.86 times at 1,024 tokens & 1.52 at 4,096, for 5 to 21 GiB more memory), and then I left it out of the entry.

## Limits

Here's what I know is weak or unproven.

- The training-step gain is small & it's only there at small batches. Over the full-fine-tune sizes it's 3.7% - 5 of the 9 sizes are outside noise & the other 4 count as 1.0. The fixed costs I removed are a smaller share of a step once the batch or the sequence gets big, so at the largest batch that fits there's little or nothing left - 1.012 at 1,024 x 16, inside noise at 2k, 4k & 8k. 32k doesn't fit on one H200 for either side.
- _The LoRA row isn't complete._ I gave that run 4.5 hours & it needed more - it stopped after 7 of its 10 sizes, so there's no kit total for LoRA, only the per-size numbers in the table. The 3 missing sizes are the long & big ones, where I'd expect the least gain, so don't read the LoRA rows as an average.
- The grouped optimizer launch on H100 & H200 passes the benchmark's loss checks, and on the H200 it passed the four checks of Halo's own GPU test that compare it with the old launch (same kernel output, same step, same resumed state, exact device skip). That test is written for 2 GPUs & I only had 1, so I ran its checks on a single GPU through a small script, not through the test as shipped.
- The grouped launch doesn't help on B200 & B300, where Halo already had it.
- The data prep gain is real but it's about 0.7% of a run, as explained above.
- The fast encoder is compared with the HuggingFace tokenizer by tests, not by a proof.
- Everything was measured on one H200 (training) & one type of 16-CPU machine (data prep). I haven't measured on B200 or B300 hardware.

## Reproduce it

- Code: branch `opt-hf` of my Halo fork, `https://github.com/devsrijit/halo/tree/opt-hf`
- Data prep: `python scripts/benchmarks/reference/compare.py measure qwen3-4b-data-processing-cpu16` (no GPU needed, under 1 minute a launch)
- Training step: `python scripts/benchmarks/reference/compare.py run qwen3-4b-sft-1gpu --base db5cca3f` and the same for `qwen3-4b-sft-lora-1gpu` (one GPU)
- Tests, in the Halo image: `python -m pytest tests/cpu/optimizers tests/cpu/peft tests/cpu/callbacks/test_generate_examples_import_cost.py tests/cpu/trainers/test_module_walks.py tests/cpu/trainers/test_one_device_clip_in_trainer.py -q` (817 passed) and `python -m pytest tests/cpu/conventions -q` (766 passed, 4 skipped because a tokenizer was not in the cache). On one GPU: `tests/gpu/optimizers/test_adamw_bf16.py` passes. `test_adamw_bf16_fused.py` needs exactly 2 GPUs, so I did not run it

## What I used from others

| Material                      | Use                                                                | Licence      |
| ----------------------------- | ------------------------------------------------------------------ | ------------ |
| Halo 1.3.0                    | The framework I changed                                            | Halo License |
| gigatoken 0.9.0               | Rust BPE encoder, already in the Halo image as an optional backend | MIT          |
| `Qwen/Qwen3-4B-Instruct-2507` | Model of the benchmark rows                                        | Apache-2.0   |

## Platforms used

| Platform     | What I used it for                                         |
| ------------ | ---------------------------------------------------------- |
| Hugging Face | CPU jobs for the data prep measurements, storage           |
| Lovable      | Hosts this site & its agent helped me build parts of it    |
| Modal        | Early measurement jobs                                     |
| NVIDIA Brev  | One H200 for the profiles & the training-step measurements |
| Claude Code  | The coding agents I orchestrated                           |

Same as my other entries, I built this the way I think software gets built now - one person leading a team of coding agents on a bigger problem than I'd normally take on alone. Picking the tracks was quick - I didn't want to waste any more time finding my track - I just wanted to choose the tracks & start the work. Some calls I pushed back on though. When the agent asked me to pick a shortlist of entries from a short summary, I told it no: I refused to decide because your explanations are sometimes compressed & summarized - I get why, but that doesn't work for me when I'm making key decisions like this. It came back with the full picture & then I decided.

Team lead: @devsrijit
