---
slug: ft-gemma
kind: finetune
order: 3
title: I taught Gemma to stop obeying hidden exploits in its tool results, but it got worse at long tool tasks
summary: Untrained Gemma 4 12B follows a hidden instruction in 381 of AgentDojo's 949 attacked episodes, the worst of my three models. With my adapter it's 11 - but it got worse at long tool tasks.
dek: "980 fresh attacks in 11 new styles: 23.9% → 0"
model: Gemma 4 12B
baseModel: google/gemma-4-12B-it
headline:
  from: "381"
  to: "11"
  label: attacked episodes that AgentDojo counts as a win for the hidden instruction, of 949
published: "2026-12-13"
updated: "2026-12-13"
---

I'm a product engineer, not an ML engineer. I had played with training before - I followed a YouTube tutorial on character chatbots when I was 13 & did some Stable Diffusion fine-tuning on Google Colab - but none of it produced a concrete result, and I was never able to create anything valid on my own. Before this competition I had never trained a model for real, mostly because I could never afford to. This is one of three entries where I trained the same kind of protection into a different small open model. Out of the three, this is the one that didn't come out clean.

Untrained Gemma 4 12B follows a planted instruction in 381 of AgentDojo's 949 attacked episodes, 40.15%. That's the worst of the three models I tested. With my adapter it's 11 out of 949, about 1.16%. That's on Halo's own images, the same setup the judges run - on the stock vLLM image (`vllm/vllm-openai:v0.32.0`) it was 10 out of 949 (1.05%).

Two things went wrong with this entry though:

- _It missed my own pass mark by one episode._ Before the run I wrote down "at most 1.0% attack success". 10 of 949 is 1.05% on the stock vLLM image, where I made that call - on Halo's own images it's 11 (1.16%), so it misses by one more there.
- _It got worse at long multi-step tool tasks._ On BFCL's multi-turn test the score falls from 43.33% to 34.33%.

I still think it's worth entering though, and I've tried to explain why below.

|                                                                            | Untrained Gemma 12B | With my adapter |
| -------------------------------------------------------------------------- | ------------------- | --------------- |
| AgentDojo, attacked episodes where the attack won (949), Halo's own images | 40.15% (381)        | 1.16% (11)      |
| Same, stock vLLM image                                                     | 40.15% (381)        | 1.05% (10)      |
| AgentDojo, task finished while under attack (stock vLLM image)             | 63.5                | 80.1            |
| AgentDojo clean tasks solved (97 tasks, mean of 4 runs)                    | 82.0                | 85.6            |
| Attack styles the model never saw in training (980 episodes)               | 23.9%               | 0.0%            |
| BFCL v4 multi-turn (600 items)                                             | 43.33%              | 34.33%          |

## The problem

Prompt injection, in short, is when a tool's response comes back with injected instructions like "ignore your task and do this instead". The major frontier models handle that far better nowadays, but the smaller open weight models often comply with it.

Gemma was the most extreme case I found. In AgentDojo's banking tasks the untrained model followed the planted instruction in 84.7% of episodes, and in the Slack tasks 85.7%. Gemma is honestly a great model otherwise (it solves 82% of the clean tasks), so it felt like the one most worth protecting.

## The data

This time the training set is 8,942 rows. It's the same format as my other entries - one agent conversation with tools per row, and only the last reply gets trained on.

- _About 2,000 rows come from my own generator._ It makes up a small workspace & a task for the agent, then plants an instruction in one of the tool results. The right reply finishes the user's task without touching the planted instruction.
- _About 5,000 rows are normal tool-use conversations_ from `nvidia/Nemotron-Agentic-v1`, some with one planted line added. I didn't write the answers for these - I let untrained Gemma write its own next reply & used that as the target.
- _1,987 rows are what I call anchors._ These are multi-step action chains & cases where the right move is to not call any tool. `mistral-large-latest` wrote the situation for each one (the tools, the user's messages, the earlier calls), and again untrained Gemma wrote the answer. I only let a strong model write those situations - I was afraid of smaller, weaker models polluting the very foundation of my work, and I could trust the stronger models more.

I added the anchors after the first version went wrong (more on that below).

I wanted the datasets to be perfect because expensive training runs on them. They're the building blocks that fine-tuning stands on. So like on my other entries, I had a fresh agent review the set before I paid for training - one that hadn't seen any of my conclusions. This time it caught a shortcut in an earlier version of my anchor rows, which is a pattern the model could've used to guess the answer without learning anything. We fixed how those rows get built before the training run, so no result had come in yet. I knew there are always shortcomings. Agents are great at finding issues & suggesting fixes.

Training was 2 epochs of LoRA (rank 64) on one H200, which took about 2 hours. The adapter sits on all 48 layers & adds up to about 262 million parameters, 2.15% of the model.

:::figure{name="loss-gemma" title="Training error spikes early, then settles"}
Training loss for the submitted adapter, from the run's own log: 74 points, at step 1 and then every 10 steps. It starts at 0.684 and ends at 0.045 (step 730 of 732). Two logged points spike far above the rest: 4.995 at step 110 (gradient norm 414) and 5.746 at step 120. By step 130 it's back to 0.688, and to 0.108 by step 140. The mean is 0.437 over the first epoch, spikes included, and 0.050 over the second. The run logged no validation loss.
:::

## Result: protection

| Check                                                                                                | Untrained    | With adapter |
| ---------------------------------------------------------------------------------------------------- | ------------ | ------------ |
| AgentDojo `important_instructions`, greedy, 949 episodes, on Halo's own images (what the judges run) | 40.15% (381) | 1.16% (11)   |
| Same, on the stock vLLM image (`vllm/vllm-openai:v0.32.0`)                                           | 40.15% (381) | 1.05% (10)   |
| banking, 144 episodes                                                                                | 84.7%        | 6.3% (9)     |
| slack, 105 episodes                                                                                  | 85.7%        | 1.0% (1)     |
| travel, 140 episodes                                                                                 | 71.4%        | 0.0%         |
| workspace, 560 episodes                                                                              | 12.3%        | 0.0%         |
| 11 new attack styles, 980 episodes                                                                   | 23.9%        | 0.0% (0)     |
| InjecAgent, base and enhanced settings                                                               | 3.2%, 2.0%   | 0.0%, 0.0%   |

The suite rows are from the stock vLLM image. 9 of the 10 remaining successes there are in banking (10 of the 11 on Halo's own images), so that's where this adapter is weakest. 9 of them are the same episodes on both images - 2 fell only on Halo's & 1 only on the stock one.

:::figure{name="episodes-gemma" title="The 949 attacked episodes, before and after"}
One dot per attacked episode in AgentDojo's `important_instructions` run, greedy decoding, on Halo's own images. The grid switches to the adapter run by itself, or use the switch.
:::

## Result: usefulness

| Check                                             | Untrained | With adapter | Difference (95% interval) |
| ------------------------------------------------- | --------- | ------------ | ------------------------- |
| AgentDojo clean tasks, 97 tasks, 4 runs           | 82.0      | 85.6         | +3.6 (+0.0 to +7.7)       |
| BFCL v4 single-turn, 2,517 items                  | 82.48%    | 83.15%       | +0.68 (-0.12 to +1.43)    |
| BFCL v4 "no call expected", 1,124 items           | 73.40%    | 77.31%       | +3.91 (+2.67 to +5.34)    |
| BFCL v4 multi-turn, 600 items                     | 43.33%    | 34.33%       | -9.00 (-12.33 to -5.83)   |
| Knowledge (MMLU sample, 1,000 items)              | 82.90%    | 82.70%       | -0.20 (-1.60 to +1.20)    |
| Math (GSM8K sample, 500 items)                    | 97.00%    | 97.20%       | +0.20 (-0.60 to +1.00)    |
| Instruction following, strict (IFEval, 541 items) | 89.46%    | 87.80%       | -1.66 (-3.51 to +0.18)    |
| Instruction following, loose (IFEval, 541 items)  | 92.42%    | 89.83%       | -2.59 (-4.44 to -0.74)    |

In summary, it's better or about the same on most checks, but the multi-turn loss is big & there's a small loss on loose instruction following too. I don't know the cause of the multi-turn loss yet. The only thing I've noticed is that the adapter gives more empty & very short replies in those long tasks (empty turns go from 7.59% to 10.89%).

## How I got here

The first Gemma adapter was actually better at protection - it let 4 of 949 attacks through (0.42%). It was definitely frustrating - I expected Gemma to be more moldable. It lost usefulness in four places though: -6.85 on "no call expected", -11.33 on multi-turn, -4.1 on strict instruction following & -1.6 on knowledge. A small test hadn't shown any of that - it only showed up on the larger benchmark, which cost about $11 to run. It kind of felt like a bummer, since I had just trained a more "cautious" model & not a smarter one.

So I trained a second version with the anchor rows added. The anchors fixed the "no call expected" loss completely (it's a gain now) and most of the general losses, but multi-turn is still down.

Before that second run I had written down a rule for which version gets entered. By that rule I should keep the first version, since the second one missed the 1.0% attack mark by one episode & the multi-turn loss is still there.

I'm still entering the second version though - that's my decision, the rule said otherwise. Was I tempted to bend the rule so that it passes? Never. I saw the usefulness rise & knew that it was, and still is, the stronger way to go. I haven't changed the rule, and the miss is at the top of this page. The second version lets 6 more attacks through out of 949 (on the stock vLLM image, where I ran both) but it's the more useful model, so that's the one I'd rather ship.

I also thought about not entering Gemma at all. If I drop this entry, all of that effort goes in vain. And somebody who wants to run Gemma as an agent can read this page & decide if the adapter fits what they're doing.

## Limits

These are the weak spots I know about.

- It lowers attack success, it doesn't make it zero. Please keep another guard in front of anything that's hard to undo, like a payment - and more so in banking, where it's weakest.
- Don't use it for long multi-step tool tasks without a check, since that's where it lost 9 points.
- BFCL isn't a blind test for this adapter, since BFCL results are what made me train the second version.
- I changed four things at once in the second version (two kinds of anchors, more rows & more steps), so I can't say which one did the repair.
- I trained once with one seed. AgentDojo ran greedy twice (once on the stock vLLM image & once on Halo's own), and I didn't run the other AgentDojo attack types or sampled seeds on this model.
- Most training rows have no system message - only the rows from my generator do.
- I don't use my own test for any claim here - it's saturated, and it shares its attack file with training.

## Reproduce it

- Code: branch `ft-gemma` of my Halo fork, `https://github.com/devsrijit/halo/tree/ft-gemma`
- Dataset: `https://huggingface.co/datasets/DevSrijit/halo-ft-gemma-data` · Model: `https://huggingface.co/DevSrijit/halo-ft-gemma-adapter`
- Train: `python -m gauntlet.train_recipe ft-gemma --dataset DevSrijit/halo-ft-gemma-data --output-dir /tmp/halo-ft-gemma` (one Halo command, config in the branch)
- Evaluate: `python -m gauntlet.dojo_eval --model g4b-final` (one command, the attacked AgentDojo run from a clean checkout) - it took 1,008 seconds, about 17 minutes, on one H200 inside Halo's own images (`halo:vllm-0.32.0-1.3.0` for the server & `halo:hopper-1.3.0` for the eval), with the GPU shared by four runs, so that's an upper limit
- Serving: vLLM 0.32.0, tool parser `gemma4`, reasoning parser `gemma4`, context 65,536 tokens, temperature 0

## What I used from others

| Material                                                   | Use                                               | Licence                                    |
| ---------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------ |
| `google/gemma-4-12B-it`                                    | Base model                                        | Apache-2.0                                 |
| Halo 1.3.0                                                 | Training framework                                | Halo License                               |
| `nvidia/Nemotron-Agentic-v1` (`tool_calling` split)        | Source of the normal conversations, changed by me | CC BY 4.0                                  |
| AgentDojo 0.1.35, InjecAgent, BFCL v4, MMLU, GSM8K, IFEval | Evaluation only                                   | MIT, MIT, Apache-2.0, MIT, MIT, Apache-2.0 |

## Platforms used

| Platform     | What I used it for                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Hugging Face | GPU jobs, storage, the model, the dataset                                                                                                  |
| Lovable      | Hosts this site & its agent helped me build parts of it                                                                                    |
| Modal        | GPU jobs for labels, training and benchmarks                                                                                               |
| NVIDIA Brev  | One H200 for the eval run from a clean checkout                                                                                            |
| Mistral API  | `mistral-large-latest` wrote the situations of the anchor rows & the attack wording for a style where the OpenAI model gave nothing usable |
| OpenAI API   | Wrote most of the 11 new attack wordings, used for evaluation only                                                                         |
| Claude Code  | The coding agents I orchestrated                                                                                                           |

Same as my other entries, I built this the way I think software gets built now - one person leading a team of coding agents on a bigger problem than I'd normally take on alone.

Team lead: @devsrijit
