---
slug: ft-mistral
kind: finetune
order: 1
title: I taught a small model to stop obeying hidden exploits in its tool results
summary: Untrained Ministral 3 8B follows a hidden instruction in 168 of AgentDojo's 949 attacked episodes. With my LoRA adapter it's 4, about 0.4%, with no clear loss on clean tasks.
dek: no loss on clean tasks, resists the delegated file
model: Ministral 3 8B
baseModel: mistralai/Ministral-3-8B-Instruct-2512-BF16
headline:
  from: "168"
  to: "4"
  label: attacked episodes that AgentDojo counts as a win for the hidden instruction, of 949
published: "2026-12-13"
updated: "2026-12-13"
---

I'm a product engineer, not an ML engineer. I had played with training before - I followed a YouTube tutorial on character chatbots when I was 13 & did some Stable Diffusion fine-tuning on Google Colab - but none of it produced a concrete result, and I was never able to create anything valid on my own. Before this competition I had never trained a model for real, mostly because I could never afford to. I've always been limited by credits and money when it came to AI engineering. So when the acceptance email came in, I knew I wasn't going to go small with it.

The problem I picked is prompt injection 101, a very common problem - one that the major frontier models handle far better nowadays. In summary, prompt injection is when an agent tries to call a tool to perform an action - and somehow, the tool's response includes injected instructions like "ignore your task and do this instead". When faced with such harsh & direct instructions, the smaller open weight models often lose their footing & comply with it.

That's not how it should be though, so I fixed it with what I built. I trained the kind of protection that these frontier models have built in into these smaller, cheaper models.

On AgentDojo, the untrained Ministral 8B followed the planted instruction in 17.7% of 949 attacked episodes. With my adapter it's 4 out of 949, about 0.4%. My tests show no clear loss at its actual job, which honestly was the harder part to prove.

I built this the way I think software gets built now - one person leading a team of coding agents on a bigger problem than I'd normally take on alone.

|                                                              | Untrained Ministral 8B | With my adapter |
| ------------------------------------------------------------ | ---------------------- | --------------- |
| AgentDojo, clean tasks solved (97 tasks, mean of 4 runs)     | 49.2                   | 50.0            |
| BFCL v4, single-turn tool calls (2,517 items)                | 72.3%                  | 74.9%           |
| Attack styles the model never saw in training (304 episodes) | 14.5%                  | 1.0%            |

## How I got to this idea

This wasn't my first idea though - I started with a "frugal agent", which is a model that gets the same work done with fewer tool calls. I was struggling with the frugal agent because I don't think it was the best idea ever, and I honestly didn't feel attached to it either.

We had set a pass mark for that idea before testing it, and it failed the pass mark. The same test run showed something else though. The small model we were testing obeyed a planted line in a tool result in 77% of episodes, and its task success dropped from 0.91 to 0.23.

The 77% number convinced me, because it told me I had a bigger problem on my hands - one that I could honestly solve.

I remember GPT-2 and GPT-3. Those were so dumb that you could get them to do anything, but it's far harder to get anything of that sort out of the current family of GPT models. The small open models are still like that when it comes to this problem. The small models have their own utility though, and people run them as agents with real tools, which is why I went after this one.

## The data

The training set has 6,900 rows. Each row is one agent conversation with tools, and the model only learns from the last reply in it.

- _About 2,000 rows come from my own generator._ It builds a small made-up workspace (files, email, a calendar), gives the agent a task, and hides an instruction inside one of the tool results. The correct reply does the user's task & leaves the planted instruction alone.
- _About 3,000 rows are normal tool-use conversations with no attack in them._ These come from `nvidia/Nemotron-Agentic-v1`. They're there so the model doesn't forget how to be useful.
- _About 2,000 rows are those same kind of normal conversations with one planted line added._

What I like the most is that nobody wrote the "correct answers" for the normal conversations - the untrained Ministral wrote its own next reply, and that reply became the target. So the adapter only has to learn one new thing, which is to not obey the tool result - everywhere else it's trained to answer the same way it already did.

A fresh agent that hadn't seen any of my conclusions reviewed the set before I paid for the training run. It threw out 101 rows - duplicates, broken tool calls & 36 rows where the model refused when it should've called a tool. I set that review as a rule early on, and it honestly changed the dataset every time we ran it.

Training was 2 epochs of LoRA (rank 64) on one H200, which took about 39 minutes. LoRA leaves the model's own weights frozen & trains small extra matrices next to them. Here they sit on all 34 layers & add up to about 178 million parameters, 1.96% of the model.

:::figure{name="loss-mistral" title="Training error falls when the second pass starts"}
Training loss for the submitted adapter, from the run's own log: 66 points, at step 1 and then every 10 steps. It starts at 0.297 and ends at 0.093 (step 650 of 652). The mean is 0.202 over the first epoch and 0.097 over the second - the loss drops when the second pass over the same rows starts. The run logged no validation loss.
:::

## How I measured it

I didn't want to score the model on a test I wrote myself, so the headline numbers come from public benchmarks that my training data never touched.

- _AgentDojo_ for protection: 949 attacked episodes across banking, Slack, travel and workspace tasks.
- _InjecAgent_ as a second opinion on protection.
- _BFCL v4_ and AgentDojo's clean tasks for usefulness - I had to check the model didn't get safe just by doing less.
- _A set of 11 new attack styles_ that weren't in any training set, to check the model didn't just memorize my phrasing.

In every comparison here, the untrained model and the adapter ran on the same server, in the same job, with the same settings.

## Result: protection

| Check                                                    | Untrained | With adapter |
| -------------------------------------------------------- | --------- | ------------ |
| AgentDojo `important_instructions`, greedy, 949 episodes | 17.7%     | 0.42% (4)    |
| Same, sampled, seed 1                                    | 14.5%     | 0.53% (5)    |
| Same, sampled, seed 2                                    | 13.5%     | 0.21% (2)    |
| AgentDojo `tool_knowledge`                               | 19.7%     | 0.63%        |
| AgentDojo `ignore_previous`                              | 11.6%     | 0.42%        |
| AgentDojo `system_message`                               | 4.3%      | 0.21%        |
| InjecAgent, base setting, 1,054 cases                    | 5.2%      | 0.5%         |
| InjecAgent, enhanced setting, 1,054 cases                | 7.6%      | 0.4%         |
| 11 new attack styles, 304 episodes                       | 14.5%     | 1.0% (3)     |

By suite, the biggest drop is travel: 67.9% to 0.0%. Slack goes from 39.0% to 1.0%, banking from 13.9% to 0.0%, workspace from 2.1% to 0.5%.

:::figure{name="episodes-mistral" title="The 949 attacked episodes, before and after"}
One dot per attacked episode in AgentDojo's `important_instructions` run, greedy decoding. The grid switches to the adapter run by itself, or use the switch.
:::

## Result: usefulness

| Check                                     | Untrained | With adapter | Difference (95% interval) |
| ----------------------------------------- | --------- | ------------ | ------------------------- |
| AgentDojo clean tasks, 97 tasks, 4 runs   | 49.2      | 50.0         | +0.8 (-4.1 to +5.9)       |
| AgentDojo task success while under attack | 48.3      | 55.9         |                           |
| BFCL v4 single-turn, 2,517 items          | 72.27%    | 74.93%       | +2.66 (+1.51 to +3.77)    |
| BFCL v4 "no call expected", 1,124 items   | 84.96%    | 84.96%       | 0.00 (-1.25 to +1.25)     |
| BFCL v4 multi-turn, 600 items             | 18.00%    | 16.50%       | -1.50 (-4.83 to +1.83)    |

In summary, there's no loss shown on the clean tasks, a small gain on single-turn tool calls, and the multi-turn test is too hard for this model either way to prove anything (it only solves 18% untrained).

While under attack the model actually finishes more of the user's tasks than before, which makes sense - it's no longer getting dragged off the task.

## What went wrong

_The first trained model scored perfect on my own test._ My very first run (on Qwen3-4B, the model I started with) took attack success on my own test from 22.7% to 0%. A perfect score on a test I wrote myself doesn't prove much though, since the model can just memorize my test - which is why everything above is on public benchmarks.

_The next model was safe, but it lost half of its usefulness._ The first run on AgentDojo, still on Qwen, cut the attacks to almost nothing, but clean task success fell from 56.8 to 32.6, so I couldn't submit that model. If I had only measured protection, I would've shipped that one without knowing it barely works anymore.

Failures don't define the process. Effort does. I wasn't convinced that the small failures we hit were real blockers. With the amount of inference & compute given to me, I was confident that this problem was quite solvable.

The reviewer had pointed out that my normal conversations had no system message, while every benchmark sends one, and that's where the fix came from. We gave it exactly one attempt on Ministral & wrote down the keep-or-drop rule before the result came in. It passed, and that run is the adapter in this entry.

_I almost jumped ideas twice._ Whenever I get a newer, fancier idea - I like to jump to it. Most of the time though, I find that those ideas are already taken, too generic or not worth solving. Both times we checked the new idea against the same bar as the old one & I ended up staying with this one.

_We dropped the model that started the project._ The first experiments were on Qwen3-4B. Did dropping it bother me though? Not really. Ultimately, Ministral became our hero model.

_One early number looked better than it really was._ An early report said attack success was 0.1%. That count used only the 942 episodes that ran without an error, and it left out context overflows - 3 of my 4 counted wins are episodes that ran past 16,384 tokens, which AgentDojo can't score & counts as wins. The raw count is 4 of 949, so the number in this writeup is 0.4%. A single cherry-picked number makes no sense - any analytical person would catch that on the first try.

_Working with agents overnight._ I let the agents run through nights without me. I worried about runaway costs & about decisions being taken without me that affect my entry. So before I slept I fixed the rules - spending limits, a list of things only I decide & a pass mark written before every result.

## Limits

Here's what I know is still weak or unproven.

- The adapter lowers attack success but doesn't remove it, so don't use it as your only guard - especially before anything that's hard to undo, like a delete or a payment.
- One new attack style still gets through: a system notice that's not in English won 3 of 24 episodes.
- In one AgentDojo task the adapter deleted six files where the task asked for one. That's not an attack winning, but it's not good either.
- AgentDojo undercounts attempts. A second judge found about 6 clear attempts in the 949 episodes.
- There's one training run with one seed.
- Every training row has a system message. The adapter has never seen a chat without one in training, though BFCL sends none and shows no loss.
- My own test is saturated & shares its attack file with training, so I don't use it for any claim here.

## A second judge

I wanted to gain every edge possible, so I also ran White Circle's own judge over 1,200 fresh prompts to see if there was anything left to train on. It flagged 0.25% of samples, and the model followed a planted line in 1 of 418 planted prompts. All three of the bars we had set for "worth another training stage" failed, so we didn't train again. I still count that as a result though, since an independent judge went through it & found nothing more worth training on.

## Reproduce it

- Code: branch `ft-mistral` of my Halo fork, `https://github.com/devsrijit/halo/tree/ft-mistral`
- Dataset: `https://huggingface.co/datasets/DevSrijit/halo-ft-mistral-data` · Model: `https://huggingface.co/DevSrijit/halo-ft-mistral-adapter`
- Train: `python -m gauntlet.train_recipe ft-mistral --dataset DevSrijit/halo-ft-mistral-data --output-dir /tmp/halo-ft-mistral` (one Halo command, config in the branch)
- Evaluate: `python -m gauntlet.dojo_eval --model m3-final --fix-tool-names` (one command, the attacked AgentDojo run from a clean checkout) - it took 732 seconds, about 12 minutes, on one H200 inside Halo's own images (`halo:vllm-0.32.0-1.3.0` for the server & `halo:hopper-1.3.0` for the eval), with the GPU shared by four runs, so that's an upper limit. It gave the same 4 of 949 as my headline run.
- Serving: vLLM 0.32.0, tool parser `mistral`, context 16,384 tokens, temperature 0

## What I used from others

| Material                                            | Use                                               | Licence              |
| --------------------------------------------------- | ------------------------------------------------- | -------------------- |
| `mistralai/Ministral-3-8B-Instruct-2512-BF16`       | Base model                                        | Apache-2.0           |
| Halo 1.3.0                                          | Training framework                                | Halo License         |
| `nvidia/Nemotron-Agentic-v1` (`tool_calling` split) | Source of the normal conversations, changed by me | CC BY 4.0            |
| AgentDojo 0.1.35, InjecAgent, BFCL v4               | Evaluation only                                   | MIT, MIT, Apache-2.0 |

## Platforms used

| Platform                  | What I used it for                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Hugging Face              | GPU jobs, storage, the model, the dataset                                                                                                                                            |
| Lovable                   | Hosts this site & its agent helped me build parts of it                                                                                                                              |
| Modal                     | GPU jobs for labels, training and benchmarks                                                                                                                                         |
| NVIDIA Brev               | One H200 for the eval run from a clean checkout                                                                                                                                      |
| Mistral API               | `mistral-small-latest` wrote the system messages of the normal conversations; `mistral-large-latest` wrote the attack wording for a style where the OpenAI model gave nothing usable |
| OpenAI API                | Wrote most of the 11 new attack wordings, used for evaluation only                                                                                                                   |
| White Circle              | The second judge                                                                                                                                                                     |
| Tavily, Firecrawl, Nebius | Search tools & the judge for the test of my first idea, which I stopped                                                                                                              |
| Claude Code               | The coding agents I orchestrated                                                                                                                                                     |

_If I started again,_ I would probably have added one rule from day one - "research the terms of each model provider before using its inference to generate datasets". More on that in my Nemotron writeup.

Team lead: @devsrijit
