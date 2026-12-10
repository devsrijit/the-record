import { useEffect, useRef, useState, type ReactNode } from "react";

import { SPEED } from "@/data/results";
import { formatInt } from "@/lib/format";
import { useReducedMotion, useSeenOnce } from "@/lib/hooks";

export const QWEN = SPEED.find((r) => r.slug === "opt-hf")!;
export const BEFORE = formatInt(QWEN.shipped);
export const AFTER = formatInt(QWEN.mine);

/**
 * When the figure plays. `undefined` until the client takes over: the server HTML and reduced
 * motion show the finished state. `false` is the start, `true` runs the steps once.
 */
export function usePlay() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useSeenOnce(ref, 0.4);
  const reduce = useReducedMotion();
  const [play, setPlay] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    setPlay(reduce ? undefined : seen);
  }, [seen, reduce]);

  const replay = () => {
    setPlay(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setPlay(true)));
  };

  const state = play === undefined ? "done" : play ? "play" : "start";
  return { ref, state, replay, canReplay: !reduce } as const;
}

/** The card, the title, the headline number and the replay button every variant shares. */
export function PipelineFrame({
  title,
  playRef,
  state,
  canReplay,
  onReplay,
  claim,
  controls,
  children,
}: {
  title: string;
  playRef: React.RefObject<HTMLDivElement | null>;
  state: string;
  canReplay: boolean;
  onReplay: () => void;
  claim: ReactNode;
  controls?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="fig pl" ref={playRef} data-state={state}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· Qwen3‑4B, 16 CPUs, identical output rows</span>
        </div>
        <div className="pl-tools">
          {controls}
          {canReplay && (
            <button type="button" className="pl-replay" onClick={onReplay}>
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
      </div>
      <div className="pl-readout">
        <span className="pl-n">{QWEN.ratio}×</span>
        <span className="pl-claim">{claim}</span>
      </div>
      {children}
    </div>
  );
}
