import { useEffect, useState } from "react";

import { Segmented } from "@/components/Segmented";

import { AFTER, BEFORE, PipelineFrame, usePlay } from "./shared";

type Side = "halo" | "mine";

/**
 * Each step as a chip. `at` is the slot it sits in for each version (0 to 3, in quarters of the
 * track); a missing slot means the step is not there in that version.
 */
const CHIPS: readonly {
  id: string;
  at: Partial<Record<Side, number>>;
  text: Record<Side, string>;
  short: Record<Side, string>;
  disk?: boolean;
}[] = [
  {
    id: "choose",
    at: { mine: 0.5 },
    text: { halo: "", mine: "Choose the rows to keep" },
    short: { halo: "", mine: "Choose rows" },
  },
  {
    id: "tokenize",
    at: { halo: 0, mine: 1.5 },
    text: { halo: "Tokenize every document", mine: "Tokenize only those, ids only" },
    short: { halo: "Tokenize all", mine: "Tokenize kept" },
  },
  {
    id: "store",
    at: { halo: 1 },
    text: { halo: "Write the copy to disk", mine: "" },
    short: { halo: "Write copy", mine: "" },
    disk: true,
  },
  {
    id: "filter",
    at: { halo: 2 },
    text: { halo: "Read it back & filter", mine: "" },
    short: { halo: "Filter copy", mine: "" },
  },
  {
    id: "pack",
    at: { halo: 3, mine: 2.5 },
    text: { halo: "Pack into training rows", mine: "Pack into training rows" },
    short: { halo: "Pack", mine: "Pack" },
  },
];

/** Variant c: one track. Halo's four passes collapse into one. */
export function Collapse({ title }: { title: string }) {
  const { ref, state, replay, canReplay } = usePlay();
  const [side, setSide] = useState<Side>("mine");

  // Played: show Halo's version first, then collapse it. The toggle takes over at any point.
  useEffect(() => {
    if (state === "done") {
      setSide("mine");
      return;
    }
    setSide("halo");
    if (state !== "play") return;
    const t = window.setTimeout(() => setSide("mine"), 1100);
    return () => window.clearTimeout(t);
  }, [state]);

  return (
    <PipelineFrame
      title={title}
      playRef={ref}
      state={state}
      canReplay={canReplay}
      onReplay={replay}
      claim={
        <>
          two of Halo&apos;s four passes go away; {BEFORE} → <b>{AFTER}</b> rows per second
        </>
      }
      controls={
        <Segmented
          label="Which version"
          options={[
            { value: "halo", label: "Halo 1.3.0" },
            { value: "mine", label: "With my changes" },
          ]}
          value={side}
          onChange={setSide}
        />
      }
    >
      <div className="cl" data-side={side}>
        <div className="cl-track">
          {CHIPS.map((c) => {
            const at = c.at[side];
            const here = at !== undefined;
            const last = c.at.halo ?? c.at.mine ?? 0;
            return (
              <div
                key={c.id}
                className="cl-chip"
                data-here={here}
                data-id={c.id}
                aria-hidden={!here}
                style={{ ["--x" as string]: here ? at : last }}
              >
                {(["halo", "mine"] as const).map((s) =>
                  c.text[s] ? (
                    <span key={s} className="cl-label" data-for={s}>
                      <span className="long">{c.text[s]}</span>
                      <span className="short">{c.short[s]}</span>
                    </span>
                  ) : null,
                )}
                {c.disk && (
                  <span className="cl-disk">
                    <svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true">
                      <ellipse cx="9" cy="4.5" rx="6" ry="2.2" />
                      <path d="M3 4.5v9c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-9" />
                    </svg>
                    on disk
                  </span>
                )}
              </div>
            );
          })}

          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="cl-pass"
              data-on={side === "halo"}
              style={{ ["--x" as string]: i, ["--w" as string]: 1 }}
            >
              <i />
              <span>pass {i + 1}</span>
            </div>
          ))}
          <div
            className="cl-pass"
            data-on={side === "mine"}
            data-side="mine"
            style={{ ["--x" as string]: 0.5, ["--w" as string]: 3 }}
          >
            <i />
            <span>1 pass · one pool of workers</span>
          </div>
        </div>

        <p className="cl-rate" aria-live="polite">
          <span data-for="halo">
            <b>{BEFORE}</b> rows per second · a tokenized copy on disk
          </span>
          <span data-for="mine">
            <b>{AFTER}</b> rows per second · the same rows, nothing written in between
          </span>
        </p>
      </div>
    </PipelineFrame>
  );
}
