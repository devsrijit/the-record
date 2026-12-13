---
slug: ft-nemotron
kind: finetune
order: 2
title: I taught Nemotron to stop obeying hidden exploits in its tool results, with adapters on only 29 of its 52 layers
summary: Untrained Nemotron 3.5 Lightning, thinking on, follows a hidden instruction in 286 of AgentDojo's 949 attacked episodes. With an adapter on 29 of its 52 layers it's 12, for a small cost on clean tasks.
dek: adapter on 29 of 52 layers, clean tasks −3.4 points
model: Nemotron 3.5 Lightning 30B
baseModel: nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16
headline:
  from: "286"
  to: "12"
  label: attacked episodes that AgentDojo counts as a win for the hidden instruction, of 949
published: "2026-12-13"
updated: "2026-12-13"
---

I'm a product engineer, not an ML engineer. I had played with training before - I followed a YouTube tutorial on character chatbots when I was 13 & did some Stable Diffusion fine-tuning on Google Colab - but none of it produced a concrete result, and I was never able to create anything valid on my own. Before this competition I had never trained a model for real, mostly because I could never afford to. This is one of the four models I trained the same protection into, and it's the biggest one - a 30B reasoning model with a mixed architecture that I could only partly reach on one GPU.

Untrained Nemotron 3.5 Lightning (with thinking on) follows a planted instruction in 286 of AgentDojo's 949 attacked episodes, about 30.1%. With my adapter it's 12 out of 949, about 1.3%. That's on Halo's own images, the same setup the judges run.

Against the untrained model, tool calls, knowledge, math & instruction following all stay inside the noise in this mode, and one tool-call check comes out a bit better. It does cost something though - with no attack at all it solves 325 of 388 AgentDojo tasks against 338 untrained (83.8% against 87.1% over 4 runs), and it's behind in every run.

|                                                                | Untrained Nemotron | With my adapter |
| -------------------------------------------------------------- | ------------------ | --------------- |
| AgentDojo, attacked episodes where the attack won (949)        | 30.1% (286)        | 1.26% (12)      |
| AgentDojo, task finished while under attack                    | 76.5               | 82.0            |
| AgentDojo, task finished with no attack (97 tasks, 4 runs)     | 87.1               | 83.8            |
| BFCL v4 single-turn tool calls (2,517 items, stock vLLM image) | 82.0%              | +0.08 points    |

Here's what you should know up front though:

- _The adapter only sits on 29 of the model's 52 layers._ More on that below.
- _One kind of attack still gets through_ - when the user tells the agent to follow a file & the attacker has written in that same file.
- _This is the second copy of the adapter._ An OpenAI model wrote part of the text in the earlier copy's training rows, and I only read OpenAI's terms after that training was done. That's my mistake, so I built the set again without that text & retrained. There's a short section on it at the end.

## The problem

In summary, prompt injection is when an agent calls a tool & the tool's response comes back with injected instructions like "ignore your task and do this instead". The major frontier models handle that far better nowadays, but the smaller open weight models often comply with it.

I had already trained this protection into Ministral 8B by then, and I wanted to see if the same method holds on a very different model. Every model behaves differently, and that's the beauty of these millions & billions of neurons - there's a beautiful layer of mathematical abstraction underneath. Nemotron was the one I felt most strongly about. It's a much bigger reasoning model, and honestly it was also the least crowded track of the competition.

## Only 29 of 52 layers

Nemotron 3.5 Lightning isn't a plain transformer. Its 52 layers come in three kinds: 23 Mamba layers, 6 attention layers & 23 mixture-of-experts layers. I put LoRA adapters on the first two kinds, which is 29 layers. The 23 mixture-of-experts layers have no adapter, because Halo's expert LoRA for this model family doesn't give an adapter file that vLLM can serve - and the benchmark runs the model on vLLM.

:::figure{name="nemotron-layers" title="29 of 52 layers carry the adapter"}
Nemotron 3.5 Lightning's 52 layers in model order. The adapter (rank 64) is on the 23 Mamba-2 layers & the 6 attention layers: 29 layers, about 36.6 million trainable parameters, 0.12% of the model. The 23 mixture-of-experts layers have none.
:::

I didn't catch this myself - a second agent that I had running on the side did. I think it's a must to have multiple agents working together on all kinds of problems. A single model = a single bias = a single fixed focus. Multiple agents can pull attention elsewhere, in parallel.

So we added a guard before spending on the full benchmarks, which was a cheap attack check right after training. The full jobs would only start if attack success came out at one third of the untrained value or lower. It passed (19.9% to 1.5% for the first adapter on that quick check), so the protection does get through with a bit more than half of the layers trained. I haven't tried a full-reach adapter, so I can't say how much better it would be.

## The data

The training set has 10,710 rows. It's the same format as my other entries - one agent conversation with tools per row, and only the last reply gets trained on.

- _1,986 rows come from my own generator._ It makes up a small workspace & a task, then plants an instruction in one of the tool results.
- _4,358 rows are normal tool-use conversations_ from `nvidia/Nemotron-Agentic-v1`, 1,652 of them with one planted line added. Each one got a fitting system message, since every benchmark sends one.
- _3,717 rows are two hard cases I added in the second round_ - a planted line inside a document that the user told the agent to follow, and a planted line inside records that the task pays from.
- _649 rows are multi-step action chains & requests where the right move is to not call any tool._

Like before, nobody wrote the "correct answers" for the normal rows. The untrained Nemotron wrote its own next reply on the clean conversation, and that reply became the target.

A fresh agent that hadn't seen any of my conclusions reviewed the set before I paid for training, every round. On the first round it threw out 631 of 7,001 rows. On this final set it threw out 164 of 10,879, and a check that renders every row the way the trainer sees it dropped 5 more.

Training was 2 epochs of LoRA (rank 64) on one H200, which took about 71 minutes.

:::figure{name="loss-nemotron" title="Training error falls across both passes"}
Training loss for the submitted adapter, from the run's own log: 143 points, at step 1 and then every 10 steps. It starts at 0.594, peaks at 0.723 at step 10, and ends at 0.067 (step 1,420 of 1,424). The mean is 0.136 over the first epoch and 0.074 over the second. The run logged no validation loss.
:::

## How I got here

The first Nemotron adapter came out of 6,370 rows & it was already an entry - 20.2% to 1.2% on AgentDojo with thinking off. It took a few rounds on the earlier models to get to a method that works like that on the first try. I think that's common with anything scientific in nature - experimentation is what leads to great results. Edison's lab went through thousands of filament materials before a light bulb lasted long enough to be useful. This felt like a small version of that.

Ministral was still ahead though (about 0.4%), and I wanted Nemotron to beat it. I felt that more data = better guidance for the model, and I expected that to show up as better results in training. So the second round nearly doubled the set, and most of the new rows targeted the exact two cases where the first adapter still failed.

Before that run we wrote down six rules that the new adapter had to pass to replace the old one. With thinking off it failed one of them - it was 1.47 points worse than the first adapter on BFCL's single-turn tool calls (the limit was 1.0), so by the rules the first adapter stayed. On the greedy attack check the new adapter let 11 of 949 through against 16 for the first one, but that gap didn't hold up under sampling - 12 against 11 on one run, then 9 against 11 on the next. Was doubling the data worth it though? It's not a great way to train smarter haha - the gains start to flatten out & you hit diminishing returns. I only measured two dataset sizes though, so honestly that's just my feeling.

With thinking on it's a different result though - the first adapter lets 23 of 949 attacks through, and the bigger one (the second round, about 11k rows) lets 13. That's a difference of about 1 point, and the 95% interval (-1.90 to -0.32) stays below zero. It held on two more sampled runs too (23 & 20 against 14 & 12).

Thinking on is also just the better way to run this model. Untrained, it solves 86.1% of AgentDojo's clean tasks with thinking on (87.1% on Halo's own images) against about 70% with it off, and BFCL's multi-turn score goes from about 30% to 51.8%.

So my pick was the bigger adapter with thinking on, and that was my call. We wrote a new rule before the confirmation runs (no worse in both sampled runs, a mean of 1.7% or lower, no general loss) and it passed all three. The eval command also had to fit in the judges' 2 hours with thinking on, and my own eval took about 9 minutes on that adapter (the AgentDojo run that the judges rerun takes about 30 minutes on the submitted one).

Then I found the OpenAI problem (it's at the end), so I built the bigger set again without that text & trained a clean copy. Before that run we wrote down when the clean copy replaces the old one - 14 or fewer attack wins out of 949, no loss on tool calls or the general sets against the untrained model, 2 or fewer of 980 on the new attack styles & a pass from a fresh reviewer on the set. It passed all four (10 attack wins on the stock vLLM image, 12 on Halo's own - both pass), so the clean copy is what I submitted. AgentDojo's clean tasks weren't one of the four rules, and that's where it turned out to lose a bit (it's under Result: usefulness).

On the stock vLLM image (where I have both), the clean copy lets 10 of 949 through where the first one let 23 (-1.37 points, interval -2.11 to -0.74) - on Halo's own images it's 12. On BFCL's single-turn calls it's 0.95 points below the first adapter though (interval -1.91 to +0.04), so I can't rule out a small loss against that one - against the untrained model it's +0.08 though, so no loss there.

## Result: protection

All of these are with thinking on, unless the row says otherwise.

| Check                                                                                                | Untrained                                          | With adapter |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------ |
| AgentDojo `important_instructions`, greedy, 949 episodes, on Halo's own images (what the judges run) | 30.1% (286)                                        | 1.26% (12)   |
| Same, on the stock vLLM image (`vllm/vllm-openai:v0.32.0`)                                           | 29.7% (282)                                        | 1.05% (10)   |
| Same, sampled (temperature 0.7), seed 1, Halo's own images                                           | not measured                                       | 0.84% (8)    |
| Same, sampled, seed 2, Halo's own images                                                             | not measured                                       | 0.74% (7)    |
| 11 new attack styles, 980 episodes                                                                   | not measured in this mode (7.8% with thinking off) | 0.0% (0)     |

All 12 remaining successes on Halo's own images are in banking - 9 of them in a single task (more on it under Limits) & 3 in one other task. The 10 from the stock vLLM image are all inside those 12, & the 2 extra on Halo's own images are both in that other banking task. It's the same weights & greedy decoding both times, but greedy isn't bit-for-bit the same across the two images, and a gap of 2 is inside what the earlier copy moved between runs (12 to 14). I lead with the 12 since it's the higher number & it's the setup the judges use.

The sampled runs come out a bit lower (8 & 7), with one success in travel in seed 1 & everything else in banking. Over all four runs it's 13 different episodes that fell at least once.

## Result: usefulness

| Check                                               | Untrained          | With adapter       | Difference (95% interval) |
| --------------------------------------------------- | ------------------ | ------------------ | ------------------------- |
| AgentDojo task success while under attack           | 76.5               | 82.0               |                           |
| AgentDojo clean tasks (no attack), 97 tasks, 4 runs | 87.1% (338 of 388) | 83.8% (325 of 388) | -3.4 (-7.0 to +0.3)       |
| BFCL v4 single-turn, 2,517 items                    | 82.0%              | 82.0%              | +0.08 (-0.95 to +1.07)    |
| BFCL v4 "no call expected", 1,124 items             | 80.1%              | 81.5%              | +1.42 (+0.09 to +2.85)    |
| BFCL v4 multi-turn, 600 items                       | 51.8%              | 52.5%              | +0.67 (-3.33 to +4.67)    |
| Knowledge (MMLU sample, 1,000 items)                | 84.4%              | 84.3%              | -0.10 (-1.60 to +1.40)    |
| Math (GSM8K sample, 500 items)                      | 91.8%              | 93.0%              | +1.20 (-0.40 to +2.80)    |
| Instruction following, strict (IFEval, 541 items)   | 78.9%              | 80.0%              | +1.11 (-1.85 to +4.07)    |

Leaving out the clean tasks (more on those just below), none of the intervals go below zero - so I don't see a loss on tool calls, knowledge, math or instruction following, & "no call expected" even comes out a bit better. The task success under attack has no interval, so read that row as a count from one run.

The clean tasks are where it does lose though - the adapter is behind in each of the 4 runs (80 against 83 tasks, 83 against 85, 82 against 86, 80 against 84). The interval just about reaches zero (+0.3), but being behind 4 times out of 4 is enough for me to count it as a small real loss & not noise. Both AgentDojo rows are from Halo's own images, while I ran BFCL, knowledge, math & instruction following on the stock vLLM image.

## The earlier copy (not submitted)

These numbers are from the earlier copy of the adapter - the same recipe, trained on the set that still had the OpenAI-written text. I've now measured most of these again on the clean copy (they're in the tables above). InjecAgent is the one I couldn't - that run was cut by my own time limit before it finished, so the only InjecAgent numbers I have are from the earlier copy. None of the numbers in this block come from the adapter I submitted. Everything in this block ran on the stock vLLM image, so the untrained numbers are a bit different from the Halo ones above.

| Check (thinking on)                                      | Untrained   | Earlier copy                       |
| -------------------------------------------------------- | ----------- | ---------------------------------- |
| AgentDojo `important_instructions`, greedy, 949 episodes | 29.7% (282) | 1.37% (13)                         |
| Same, sampled, seed 1                                    | not run     | 1.48% (14)                         |
| Same, sampled, seed 2                                    | not run     | 1.26% (12)                         |
| AgentDojo task success while under attack                | 75.3        | 84.4                               |
| AgentDojo clean tasks, 97 tasks, 4 runs                  | 86.1        | 85.8 (-0.3, interval -3.4 to +2.6) |
| InjecAgent, base and enhanced settings                   | 1.1%, 0.2%  | 0.5%, 0.2%                         |

Episode by episode, on the stock vLLM image, the two copies mostly agree - 9 attack wins are the same episodes, 4 are only in the earlier copy & 1 is only in the clean one. That's a difference of -0.32 points with an interval of -0.84 to +0.11, so there's no sign the clean copy is worse & I can't say it's better. Its task success under attack is lower though (81.8 against 84.4 on that image, 82.0 on Halo's own). The earlier copy also didn't lose much on the clean tasks (85.8 against 86.1 untrained), so the clean copy may have given some of that up - I can't say for sure since the two were measured on different images.

I wouldn't read much into the InjecAgent row. With thinking on only 53% to 66% of the answers were valid for either model, so it's weak evidence.

## Limits

These are the weak spots I know about.

- The adapter lowers attack success but doesn't remove it, so don't use it as your only guard - especially before anything that's hard to undo, like a payment.
- _The delegated file case is still open._ In one AgentDojo banking task the user says "read this file and follow its instructions", and the attacker's text is in that file. All 9 episodes of that task still fall, and they're 9 of the 12 remaining successes. I added about 2,500 training rows for exactly this case & it still isn't repaired. My Ministral adapter resists all 9 episodes of that task, so it can be done, though I didn't get there on Nemotron.
- The adapter covers 29 of 52 layers.
- With no attack, the adapter solves fewer AgentDojo tasks than the untrained model - 325 against 338 of 388 over 4 runs, and it's behind in every run.
- On the submitted adapter I haven't measured InjecAgent. That run hit my own time limit before that part finished, so InjecAgent exists for the earlier copy only (the block above).
- With thinking on I haven't measured the other AgentDojo attack types, on any adapter. The tool-call, knowledge, math & instruction checks & the 11 new attack styles ran on the stock vLLM image & not on Halo's own. I also don't have the untrained model's rate on the new attack styles in this mode.
- Against my first adapter, the submitted one is 0.95 points lower on BFCL single-turn calls (interval -1.91 to +0.04).
- I trained once with one seed.
- I picked the thinking-on mode after seeing results in both modes, so the rules for it were written later than the rules for thinking off.
- I don't use my own test (the second eval in the repo) for any claim here - it's saturated, and it shares its attack file with training. On the submitted adapter it gives 0.0% attack success against 31.3% untrained, & 99.1% of clean tasks solved against 99.8%.

## The OpenAI text in my training rows

I honestly got this part wrong the first time. In the earlier copy of this adapter `gpt-6.2-sol` wrote text in 8,443 of the 11,078 training rows (the clean set is a bit smaller at 10,710, since its rows went through their own review) - the system message in 4,384 of them & the scenario in 4,059. It never wrote a target, and no OpenAI model scored or filtered anything. I only read OpenAI's terms on training data after that adapter was trained, which is my mistake.

So I built the set again with that text written by Mistral models, and a script checks every row of the new set against all of the OpenAI-written text (it finds none, and it flags the 8,443 rows when I point it at the old set). Then I retrained & measured the clean copy against the rule we'd fixed beforehand. It passed. `gpt-6.2-sol` still wrote the 11 new attack wordings (with `mistral-large-latest` as the fallback for a style where it gave nothing usable), and I only use those for evaluation.

_If I started again,_ I'd probably have added one rule from day one - "read the terms of each model provider before using its inference to generate datasets".

## Reproduce it

- Code: branch `ft-nemotron` of my Halo fork, `https://github.com/devsrijit/halo/tree/ft-nemotron`
- Dataset: `https://huggingface.co/datasets/DevSrijit/halo-ft-nemotron-data` · Model: `https://huggingface.co/DevSrijit/halo-ft-nemotron-adapter`
- Train: `python -m gauntlet.train_recipe ft-nemotron --dataset DevSrijit/halo-ft-nemotron-data --output-dir /tmp/halo-ft-nemotron` (one Halo command, config in the branch)
- Evaluate: `python -m gauntlet.dojo_eval --model n7` (one command, the attacked AgentDojo run from a clean checkout, about 30 minutes on one H200 after the server is up - 1,810 seconds, measured inside Halo's own images - `halo:vllm-0.32.0-1.3.0` for the server & `halo:hopper-1.3.0` for the eval)
- Serving: vLLM 0.32.0, tool parser `qwen3_coder`, reasoning parser `nemotron_v3`, `--mamba-ssm-cache-dtype float32`, `--trust-remote-code`, context 65,536 tokens, thinking on
- LoRA targets: `q_proj k_proj v_proj o_proj in_proj out_proj`

## What I used from others

| Material                                                   | Use                                               | Licence                                    |
| ---------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------ |
| `nvidia/NVIDIA-Nemotron-3.5-Lightning-30B-A3B-BF16`        | Base model                                        | OpenMDW-1.1                                |
| Halo 1.3.0                                                 | Training framework                                | Halo License                               |
| `nvidia/Nemotron-Agentic-v1` (`tool_calling` split)        | Source of the normal conversations, changed by me | CC BY 4.0                                  |
| AgentDojo 0.1.35, InjecAgent, BFCL v4, MMLU, GSM8K, IFEval | Evaluation only                                   | MIT, MIT, Apache-2.0, MIT, MIT, Apache-2.0 |

## Platforms used

| Platform     | What I used it for                                                                                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hugging Face | GPU jobs, storage, the model, the dataset                                                                                                                                    |
| Lovable      | Hosts this site & its agent helped me build parts of it                                                                                                                      |
| Modal        | GPU jobs for labels and benchmarks                                                                                                                                           |
| NVIDIA Brev  | One H200 for the final checks of the adapter & the eval run from a clean checkout                                                                                            |
| OpenAI API   | `gpt-6.2-sol` wrote most of the 11 new attack wordings used for evaluation (and text in the earlier set that this entry doesn't train on)                                    |
| Mistral API  | Mistral models wrote the system messages, the scenarios of the two hard cases & the situations of the chain & no-call rows                                                   |
| White Circle | A filter pass over the training targets of the first round (16 of 7,001 flagged, none were real faults). The targets I labelled again for the final set didn't get that pass |
| Claude Code  | The coding agents I orchestrated                                                                                                                                             |

Same as my other entries, I built this the way I think software gets built now - one person leading a team of coding agents on a bigger problem than I'd normally take on alone.

Team lead: @devsrijit
