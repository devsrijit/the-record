import { useEffect, useRef, useState } from "react";

import { SPEED } from "@/data/results";
import { formatInt } from "@/lib/format";
import { useReducedMotion, useSeenOnce } from "@/lib/hooks";

import type { FigureProps } from "./registry";

type Cell = { text: string; detail?: string; pass?: number } | null;

/** Each step of data prep, in order: what Halo 1.3.0 does and what the changed version does. */
const STEPS: readonly { step: string; halo: Cell; mine: Cell }[] = [
  {
    step: "Choose rows",
    halo: null,
    mine: {
      text: "Pick the rows to keep",
      detail: "from the raw text, before any tokenizing",
      pass: 1,
    },
  },
  {
    step: "Tokenize",
    halo: {
      text: "Tokenize every document",
      detail: "with everything the tokenizer returns",
      pass: 1,
    },
    mine: {
      text: "Tokenize the kept rows",
      detail: "token ids only; gigatoken, with 0.47% of the sample falling back to HuggingFace",
      pass: 1,
    },
  },
  {
    step: "Store",
    halo: { text: "Write the tokenized copy to disk", pass: 2 },
    mine: null,
  },
  {
    step: "Filter",
    halo: { text: "Filter the tokenized copy", pass: 3 },
    mine: null,
  },
  {
    step: "Pack",
    halo: { text: "Pack into training rows", pass: 4 },
    mine: { text: "Pack into training rows", detail: "same pass, same pool of workers", pass: 1 },
  },
];

const qwen = SPEED.find((r) => r.slug === "opt-hf")!;

/** Halo's data prep against the changed one, step by step. Plays the passes once when first seen. */
export function PrepPipeline({ title }: FigureProps) {
  const figure = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(figure, 0.4);
  const reduce = useReducedMotion();
  // Undefined until the client takes over: the server HTML, and reduced motion, show full bars.
  // With motion, the bars empty off-screen and fill once the figure is in view.
  const [play, setPlay] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    setPlay(reduce ? undefined : seen);
  }, [seen, reduce]);

  // Drop the attribute for two frames so the animations restart from the beginning.
  const replay = () => {
    setPlay(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setPlay(true)));
  };

  const cell = (c: Cell, side: "halo" | "mine") =>
    c ? (
      <td className="prep-cell" data-side={side} style={{ ["--pass" as string]: c.pass ?? 1 }}>
        <span className="prep-pass">pass {c.pass}</span>
        <span className="prep-text">{c.text}</span>
        {c.detail && <span className="prep-detail">{c.detail}</span>}
      </td>
    ) : (
      <td className="prep-cell none" data-side={side}>
        <span className="prep-text">not needed</span>
      </td>
    );

  return (
    <div className="fig" ref={figure}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· Qwen3-4B, 16 CPUs, identical output rows</span>
        </div>
        {!reduce && (
          <button type="button" className="prep-replay" onClick={replay}>
            Replay
          </button>
        )}
      </div>

      <table className="prep" data-play={play === undefined ? undefined : String(play)}>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Step</span>
            </th>
            <th scope="col">
              Halo 1.3.0{" "}
              <span>
                {formatInt(qwen.shipped)} rows/s <i>· 4 passes</i>
              </span>
            </th>
            <th scope="col">
              With my changes{" "}
              <span>
                {formatInt(qwen.mine)} rows/s <i>· 1 pass</i>
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          {STEPS.map((s) => (
            <tr key={s.step}>
              <th scope="row">{s.step}</th>
              {cell(s.halo, "halo")}
              {cell(s.mine, "mine")}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
