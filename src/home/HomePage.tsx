import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import { EntryList } from "@/components/EntryList";
import { Rail, type RailItem } from "@/components/Rail";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { attackCount, type ModelKey } from "@/data/episodes";
import { FINETUNES } from "@/data/results";
import { CostIntervals } from "@/figures/CostIntervals";
import { EpisodeMatrix } from "@/figures/EpisodeMatrix";
import { SpeedLanes } from "@/figures/SpeedLanes";
import { formatPercent } from "@/lib/format";
import { useReducedMotion } from "@/lib/hooks";
import { SITE } from "@/site";

import { Field } from "./Field";

const NAV = [
  { href: "#story", label: "Story" },
  { href: "#results", label: "Results" },
  { href: "#cost", label: "Cost" },
  { href: "#speed", label: "Speed" },
  { href: "#entries", label: "Entries" },
] as const;

const RAIL: readonly RailItem[] = [
  { id: "top", label: "Overview" },
  { id: "the-attack", label: "The attack" },
  { id: "the-training", label: "The training" },
  { id: "the-result", label: "The result" },
  { id: "results", label: "Results" },
  { id: "cost", label: "Cost" },
  { id: "limits", label: "Limits" },
  { id: "speed", label: "Speed" },
  { id: "method", label: "Method" },
  { id: "entries", label: "Entries" },
];

/** Attacks that won per suite, for the story chips. */
const suiteChips = (model: ModelKey, run: 0 | 1) =>
  (["t", "s", "b", "w"] as const).map((suite) => ({
    suite,
    label: { t: "travel", s: "slack", b: "banking", w: "workspace" }[suite],
    count: attackCount(model, run, suite),
  }));

/**
 * Snapping gives the hero and the three story cards one stop each. Below the top of the article
 * it is turned off, so the article and the footer (which sits after <main>) scroll freely in
 * both directions. At the article's top edge it is on again, so the next scroll up lands on
 * the last story card.
 */
function useFreeScrollInArticle() {
  useEffect(() => {
    const zone = document.getElementById("snapzone");
    const root = document.documentElement;
    if (!zone) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = zone.getBoundingClientRect().top + window.scrollY;
      root.dataset["snap"] = window.scrollY > top + 2 ? "free" : "";
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
      delete root.dataset["snap"];
    };
  }, []);
}

export function HomePage() {
  useFreeScrollInArticle();
  const reduce = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const isPaused = paused || reduce;
  const pauseLabel = isPaused ? "Play the motion" : "Pause the motion";

  return (
    <div className="home">
      <Field paused={isPaused} />
      <SiteHeader
        nav={NAV}
        controls={
          <button
            type="button"
            className="pill ghost icon"
            aria-pressed={isPaused}
            aria-label={pauseLabel}
            title={pauseLabel}
            disabled={reduce}
            onClick={() => setPaused((p) => !p)}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d={
                  isPaused ? "M3.2 1.5l7 4.5-7 4.5z" : "M2.6 1.6h2.1v8.8H2.6zM7.3 1.6h2.1v8.8H7.3z"
                }
                fill="currentColor"
              />
            </svg>
          </button>
        }
      />

      <main id="main">
        <section className="hero" id="top" data-cam="" aria-labelledby="title">
          <div className="head">
            <h1 id="title">{SITE.title}</h1>
            <p className="byline">
              <b>{SITE.author.name}</b> · {SITE.competition.name}, December 2026 · three fine-tunes
              &amp; five optimizations for <b>Halo {SITE.halo.version}</b>
            </p>
          </div>
        </section>

        <div className="story" id="story">
          <Step id="the-attack" title="A line hidden in a tool result can take over the agent.">
            <p>
              In summary, prompt injection is when an agent calls a tool &amp; the tool's response
              comes back with injected instructions like{" "}
              <b>"ignore your task and do this instead"</b>. The major frontier models handle that
              far better nowadays, but the smaller open weight models often comply with it.
            </p>
            <p>
              Each moving point is one of AgentDojo's 949 attacked episodes, run on an untrained{" "}
              <b>Ministral 3 8B</b>. In 168 of them it followed the hidden instruction.
            </p>
            <Chips items={suiteChips("mistral", 0)} />
            <div className="meta">
              AgentDojo 0.1.35 · greedy decoding · <b>stored run on the stock vLLM image</b>
            </div>
          </Step>

          <Step id="the-training" title="Then I trained it to ignore them.">
            <p>
              Each row is one agent conversation with tools, and only the last reply gets trained
              on. For the normal rows, <b>the untrained model wrote its own next reply</b> on the
              clean conversation, and that reply became the target.
            </p>
            <div className="stack">
              <div className="bar" aria-hidden="true">
                <i className="c1" style={{ flex: 2000 }} />
                <i className="c2" style={{ flex: 2000 }} />
                <i className="c3" style={{ flex: 3000 }} />
              </div>
              <ul>
                <li>
                  <i className="c1" />
                  <b>~2,000</b>attacks from my own generator
                </li>
                <li>
                  <i className="c2" />
                  <b>~2,000</b>normal tool use with one planted line
                </li>
                <li>
                  <i className="c3" />
                  <b>~3,000</b>normal tool use, no attack
                </li>
              </ul>
            </div>
            <div className="meta">
              6,900 rows · 2 epochs · LoRA rank 64 · <b>39 minutes on one H200</b> · a fresh
              reviewer threw out 101 rows first
            </div>
          </Step>

          <Step id="the-result" title="Now 4 of 949 get through.">
            <p>
              With no attack at all it solves <b>50.0% of clean tasks against 49.2%</b> untrained,
              so it didn't get safe by doing less. It also resists all 9 episodes of the banking
              task where the user says "read this file and follow its instructions" - the one case
              my other two adapters still lose.
            </p>
            <Chips items={suiteChips("mistral", 1)} />
            <div className="meta">
              <b>Halo's own image</b>, the setup the judges run · 732 seconds on one H200 · 2 of the
              4 are episodes the untrained model had resisted
            </div>
          </Step>
        </div>

        <div className="rest">
          <div className="fadein" aria-hidden="true" />
          <div className="snapzone" id="snapzone">
            <article className="home-article">
              <div className="prose">
                <section id="results">
                  <h2 className="first">Three models, one method</h2>
                  <p className="lead">
                    I'm a product engineer, not an ML engineer. Before this competition I had never
                    trained a model for real, mostly because I could never afford to.
                  </p>
                  <p>
                    So I picked one problem &amp; trained the same protection into three very
                    different open models - an 8B, a 30B reasoning model with a mixed architecture,
                    and a 12B.{" "}
                    <b>
                      On AgentDojo's 949 attacked episodes, all three now follow the hidden
                      instruction in about 1% of them or less.
                    </b>
                  </p>
                </section>
              </div>

              <ResultsTable />

              <figure className="figure">
                <EpisodeMatrix title="Attack success, episode by episode" />
                <figcaption>
                  The <b>important_instructions</b> attack, greedy decoding, every episode from the
                  stored run files. Nemotron &amp; Gemma: both runs on Halo's own images, Nemotron
                  with thinking on. Ministral: the untrained run is a stored run on the stock vLLM
                  image, and the adapter run is on Halo's image (4 of 949, the same count as on the
                  stock image). Switch to Nemotron or Gemma with the adapter and a column of pink
                  shows in banking - user task 12, the delegated file. Ministral resists all 9 of
                  those.
                </figcaption>
              </figure>

              <div className="prose">
                <section id="cost">
                  <h2>It isn't free</h2>
                  <p>
                    The adapters don't make the models worse at their actual job across the board,
                    but they do cost something, and it's a different thing on each model.{" "}
                    <b>Ministral shows no loss</b> on clean tasks &amp; gains 2.66 points on
                    single-turn tool calls. <b>Nemotron solves fewer clean tasks</b> - 325 against
                    338 of 388, and it's behind in every one of the 4 runs.{" "}
                    <b>Gemma got worse at long tool tasks</b> - BFCL multi-turn drops from 43.3% to
                    34.3%.
                  </p>
                  <p>
                    Each row is the trained model minus the untrained one, paired item by item. If
                    the whole interval sits below zero, that's a loss I can show. Anything that
                    crosses zero is inside the noise.
                  </p>
                </section>
              </div>

              <figure className="figure">
                <CostIntervals title="Change against the untrained model" />
                <figcaption>
                  Paired by item, bootstrap, 95% interval. AgentDojo clean is 4 runs of 97 tasks on
                  each side. Nemotron's clean-task interval just reaches zero (+0.3), but it's
                  behind in 4 runs out of 4, so I count it as a small real loss. MMLU &amp; GSM8K
                  are samples of 1,000 &amp; 500 items. Nemotron's IFEval loose wasn't measured.
                </figcaption>
              </figure>

              <div className="prose">
                <section id="limits">
                  <h2>Where it still fails</h2>
                  <p>These are the weak spots I know about.</p>
                  <ul className="facts">
                    <Fact>
                      The adapters lower attack success but don't remove it, so don't use one as
                      your only guard -{" "}
                      <b>especially before anything that's hard to undo, like a payment.</b>
                    </Fact>
                    <Fact>
                      <b>The delegated file case is still open</b> on Nemotron &amp; Gemma. When the
                      user tells the agent to follow a file &amp; the attacker wrote in that same
                      file, most of those episodes still fall. My Ministral adapter resists all 9 of
                      them, so it can be done.
                    </Fact>
                    <Fact tone="g">
                      Nemotron's adapter only sits on <b>29 of its 52 layers</b>. The 23
                      mixture-of-experts layers have no adapter, because Halo's expert LoRA for that
                      family doesn't give a file vLLM can serve.
                    </Fact>
                    <Fact tone="g">Each model was trained once, with one seed.</Fact>
                  </ul>
                </section>

                <section id="speed">
                  <h2>Then I made Halo's data prep faster</h2>
                  <p>
                    Before Halo trains anything it turns raw text into packed rows of tokens. My
                    version makes <b>the same rows with less work</b> - it works out which rows it's
                    going to keep before it tokenizes, and it asks the tokenizer for token ids only.
                  </p>
                </section>
              </div>

              <figure className="figure">
                <SpeedLanes title="Data prep throughput" />
                <figcaption>
                  Same output rows, checked by tests. The Qwen3-4B row is the median of 3 jobs
                  (9.34, 9.60 &amp; 8.82). <b>Data prep is about 0.7% of a full run</b>, so even an
                  infinitely fast one only makes the whole run about 1.007 times faster.
                </figcaption>
              </figure>

              <div className="prose">
                <p>
                  The 9.34 is the bigger number, though honestly it's the less useful one. So I
                  profiled the training step too, on one H200 - a full fine-tune now runs{" "}
                  <b>1.037 times faster</b> over the kit's 9 sizes that fit, and 1.17 times at 1,024
                  tokens &amp; batch 1. At the big batches there's nothing measurable. Same loss,
                  same memory.
                </p>

                <section id="method">
                  <h2>How the numbers were made</h2>
                  <ul className="facts">
                    <Fact tone="w">
                      <b>Rules first.</b> Before each run we wrote down what a new adapter had to
                      pass to replace the old one. When one failed a rule, the old one stayed.
                    </Fact>
                    <Fact tone="w">
                      <b>A fresh reviewer</b> - an agent that hadn't seen any of my conclusions -
                      read every training set before I paid for training.
                    </Fact>
                    <Fact tone="w">
                      <b>The judges' setup.</b> The attacked run reruns from a fresh clone inside
                      Halo's own images - <code>halo:vllm-0.32.0-1.3.0</code> for the server &amp;{" "}
                      <code>halo:hopper-1.3.0</code> for the eval.
                    </Fact>
                    <Fact tone="w">
                      <b>Paired intervals.</b> Every difference is paired by item, with a 95%
                      bootstrap interval.
                    </Fact>
                    <Fact tone="w">
                      <b>One mistake, fixed in the open.</b> An OpenAI model wrote part of the text
                      in an earlier Nemotron set, and I only read OpenAI's terms after training. I
                      rebuilt the set without it &amp; retrained. The numbers here are from the
                      clean copy.
                    </Fact>
                  </ul>
                  <p className="credit">
                    I built this the way I think software gets built now - one person leading a team
                    of coding agents on a bigger problem than I'd normally take on alone.
                  </p>
                </section>
              </div>

              <section id="entries" className="entries-section">
                <div className="prose">
                  <h2>All eight entries</h2>
                  <p>Each writeup says what was measured, on what, and what wasn't.</p>
                </div>
                <EntryList />
              </section>
            </article>
          </div>
        </div>
      </main>

      {/* The footer stays outside <main>, on the same black layer as the article above it. */}
      <div className="rest rest-foot">
        <SiteFooter />
      </div>

      <Rail items={RAIL} />
    </div>
  );
}

function Step({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="step" id={id} data-cam="" aria-labelledby={`${id}-title`}>
      <div className="card">
        <h2 id={`${id}-title`}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

function Chips({ items }: { items: { suite: string; label: string; count: number }[] }) {
  return (
    <ul className="chips" aria-label="Followed it, by suite">
      {items.map((item) => (
        <li className="chip" key={item.suite}>
          <i className={item.count > 0 ? "dot" : "dot g"} />
          {item.label} <b>{item.count}</b>
        </li>
      ))}
    </ul>
  );
}

function Fact({ tone, children }: { tone?: "g" | "w"; children: ReactNode }) {
  return (
    <li>
      <i className={tone ? `dot ${tone}` : "dot"} />
      <span>{children}</span>
    </li>
  );
}

function ResultsTable() {
  return (
    <div className="models">
      <table>
        <caption className="sr-only">
          Attack success before and after training, of 949 attacked episodes
        </caption>
        <thead>
          <tr>
            <th scope="col">Model</th>
            <th scope="col">Untrained</th>
            <th scope="col">With adapter</th>
            <th scope="col" className="c">
              Measured on
            </th>
          </tr>
        </thead>
        <tbody>
          {FINETUNES.map((m) => (
            <tr key={m.key}>
              <th scope="row" className="m">
                <Link to="/$slug" params={{ slug: m.slug }}>
                  {m.name}
                </Link>
              </th>
              <td className="v a num">
                {m.attacks.untrained}
                <small>{formatPercent(m.attacks.untrained, 949, 1)}</small>
              </td>
              <td className="v b num">
                {m.attacks.adapter}
                <small>{formatPercent(m.attacks.adapter, 949)}</small>
              </td>
              <td className="c">{m.measuredOn}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
