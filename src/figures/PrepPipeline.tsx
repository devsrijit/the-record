import { useEffect, useRef, useState } from "react";

import { SPEED } from "@/data/results";
import { formatInt } from "@/lib/format";
import { useReducedMotion, useSeenOnce } from "@/lib/hooks";

import type { FigureProps } from "./registry";

const qwen = SPEED.find((r) => r.slug === "opt-hf")!;
const BEFORE = formatInt(qwen.shipped);
const AFTER = formatInt(qwen.mine);

/** How many documents each strip draws, and which ones the filter drops. For illustration only. */
const DOCS = 28;
const DROPPED = new Set([3, 9, 16, 22, 25]);

type Pass = { what: string; note: string; drop: "none" | "now" | "gone" };

const HALO: readonly Pass[] = [
  { what: "Tokenize every document", note: "all of them", drop: "none" },
  { what: "Write the tokenized copy to disk", note: "all of them", drop: "none" },
  { what: "Read the copy back & filter it", note: "drops some", drop: "now" },
  { what: "Pack into training rows", note: "the kept ones", drop: "gone" },
];

const MINE: Pass = {
  what: "Choose the rows, tokenize only those, pack",
  note: "one pool of workers, no copy on disk",
  drop: "gone",
};

/** One pass drawn as a strip of documents. A dropped document is dark from the pass that drops it. */
function Strip({ pass, index, side }: { pass: Pass; index: number; side: "halo" | "mine" }) {
  return (
    <div className="sw-strip" aria-hidden="true">
      {Array.from({ length: DOCS }, (_, i) => {
        const dropped = DROPPED.has(i);
        const state =
          !dropped || pass.drop === "none" ? "work" : pass.drop === "now" ? "drop" : "skip";
        return (
          <i
            key={i}
            className="sw-doc"
            data-doc={state}
            data-side={side}
            style={{ ["--p" as string]: index, ["--i" as string]: i }}
          />
        );
      })}
    </div>
  );
}

/**
 * Halo's data prep against the changed one: every pass is one sweep over the same documents.
 * Both lanes start together when the figure is first seen; the changed one is done after one sweep.
 */
export function PrepPipeline({ title }: FigureProps) {
  const figure = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(figure, 0.4);
  const reduce = useReducedMotion();
  // Undefined until the client takes over: the server HTML, and reduced motion, show the end state.
  const [play, setPlay] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    setPlay(reduce ? undefined : seen);
  }, [seen, reduce]);

  // Drop to the start for two frames so the sweeps run again from the beginning.
  const replay = () => {
    setPlay(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setPlay(true)));
  };

  const state = play === undefined ? "done" : play ? "play" : "start";

  return (
    <div className="fig pl" ref={figure} data-state={state}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· Qwen3‑4B, 16 CPUs, identical output rows</span>
        </div>
        {!reduce && (
          <button type="button" className="pl-replay" onClick={replay}>
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d="M10 6a4 4 0 1 1-1.2-2.85M10 1.6v2.6H7.4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Replay
          </button>
        )}
      </div>

      <div className="pl-readout">
        <span className="pl-n">{qwen.ratio}×</span>
        <span className="pl-claim">
          four sweeps over the data become one; {BEFORE} → <b>{AFTER}</b> rows per second
        </span>
      </div>

      <div className="sw">
        <section className="sw-lane" aria-label="Halo 1.3.0: four passes">
          <header className="sw-head">
            <b>Halo 1.3.0</b>
            <span>4 passes · {BEFORE} rows/s</span>
          </header>
          <ol className="sw-passes">
            {HALO.map((pass, i) => (
              <li className="sw-pass" key={pass.what}>
                <span className="sw-n">{i + 1}</span>
                <span className="sw-what">
                  {pass.what}
                  <small>{pass.note}</small>
                </span>
                <Strip pass={pass} index={i} side="halo" />
              </li>
            ))}
          </ol>
        </section>

        <section className="sw-lane" data-side="mine" aria-label="With my changes: one pass">
          <header className="sw-head">
            <b>With my changes</b>
            <span>1 pass · {AFTER} rows/s</span>
          </header>
          <ol className="sw-passes">
            <li className="sw-pass">
              <span className="sw-n">1</span>
              <span className="sw-what">
                {MINE.what}
                <small>{MINE.note}</small>
              </span>
              <Strip pass={MINE} index={0} side="mine" />
            </li>
          </ol>
        </section>
      </div>

      <p className="pl-key">
        <span>
          <i className="sw-doc" data-doc="work" data-side="halo" /> a document worked on
        </span>
        <span>
          <i className="sw-doc" data-doc="skip" /> dropped
        </span>
        <span className="pl-aside">
          Which documents the filter drops is drawn for illustration, not measured.
        </span>
      </p>
    </div>
  );
}
