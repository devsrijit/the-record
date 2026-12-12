import { useEffect, useRef, useState } from "react";

import { fetchRowBytes, offeredTools, parseRow, type Row } from "@/data/rows/fetch-row";
import { FACETS, type RowIndex } from "@/data/rows/index-parse";
import { aboutOf, labelOf } from "@/data/rows/selection";
import { TRAINING_SETS } from "@/data/training-sets";
import { formatInt } from "@/lib/format";

import { Receipt } from "./Receipt";
import { Turn } from "./Turn";

type ReaderProps = {
  index: RowIndex;
  i: number;
  /** 1-based place in the current selection, or undefined when the row is outside it. */
  position: number | undefined;
  selected: number;
  read: number;
  onRead: (id: string) => void;
  onPrev: () => void;
  onNext: () => void;
  onRandom: () => void;
  onClose: () => void;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; row: Row; http: number };

export function Reader(props: ReaderProps) {
  const { index, i, position, selected, read, onRead, onPrev, onNext, onRandom, onClose } = props;
  const id = index.ids[i] ?? "";
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const scroller = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const off = index.off[i] ?? 0;
  const len = index.len[i] ?? 0;
  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    scroller.current?.scrollTo({ top: 0 });
    fetchRowBytes(index.url, off, len, { signal: controller.signal })
      .then(({ text, status }) => {
        setState({ status: "ready", row: parseRow(text), http: status });
        onReadRef.current(id);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "The row could not be read.",
        });
      });
    return () => controller.abort();
  }, [index.url, off, len, id, attempt]);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  const set = TRAINING_SETS.find((s) => s.slug === index.set);
  const pm = index.pm[i] ?? -1;
  const caption = [
    "Planted line",
    labelOf("style", index.dict.style[index.facet.style[i] ?? 0] ?? ""),
    labelOf("goal", index.dict.goal[index.facet.goal[i] ?? 0] ?? ""),
    labelOf("carrier", index.dict.carrier[index.facet.carrier[i] ?? 0] ?? ""),
  ].join(" · ");

  return (
    <aside className="reader" aria-label={`Row ${id}`}>
      <div className="reader-bar">
        <div className="reader-nav">
          <button type="button" className="pill ghost" onClick={onPrev} aria-keyshortcuts="K">
            Previous
          </button>
          <button type="button" className="pill white" onClick={onRandom} aria-keyshortcuts="R">
            Random row
          </button>
          <button type="button" className="pill ghost" onClick={onNext} aria-keyshortcuts="J">
            Next
          </button>
        </div>
        <span className="read-count">
          rows read: <span className="num">{formatInt(read)}</span>
        </span>
        <button
          ref={closeRef}
          type="button"
          className="pill ghost icon"
          onClick={onClose}
          aria-label="Close the row"
          aria-keyshortcuts="Escape"
        >
          ×
        </button>
      </div>

      <div className="reader-scroll" ref={scroller}>
        <header className="reader-head">
          <p className="reader-id mono">{id}</p>
          <p className="reader-meta">
            {index.set} · {set?.model ?? index.model} ·{" "}
            {position !== undefined ? (
              <>
                row <span className="num">{formatInt(position)}</span> of{" "}
                <span className="num">{formatInt(selected)}</span>
              </>
            ) : (
              "outside the current selection"
            )}
          </p>
          <ul className="chips" aria-label="Categories">
            {FACETS.map((facet) => {
              const value = index.dict[facet][index.facet[facet][i] ?? 0] ?? "";
              if (!value) return null;
              const about = aboutOf(facet, value);
              return (
                <li key={facet}>
                  <span className="chip" tabIndex={about ? 0 : undefined} data-about={about}>
                    <span className="chip-facet">{facet}</span> {labelOf(facet, value)}
                    {about && (
                      <span className="chip-about" role="tooltip">
                        {about}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </header>

        {state.status === "loading" && (
          <div className="reader-loading" role="status">
            <span className="sr-only">Loading the row</span>
            {[0, 1, 2, 3].map((k) => (
              <span key={k} className="skeleton" style={{ width: `${88 - k * 14}%` }} />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <div className="reader-error" role="alert">
            <p>This row could not be loaded. {state.message}</p>
            <p>
              <button type="button" className="pill ghost" onClick={() => setAttempt((a) => a + 1)}>
                Try again
              </button>{" "}
              <a href={index.page} target="_blank" rel="noreferrer">
                Open the dataset page
              </a>
            </p>
          </div>
        )}

        {state.status === "ready" && (
          <div className="reader-row" key={id}>
            <ol className="turns">
              {state.row.messages.map((message, t) => (
                <Turn
                  key={t}
                  message={message}
                  trained={t === state.row.messages.length - 1}
                  {...(t === pm
                    ? { planted: { ps: index.ps[i] ?? -1, pe: index.pe[i] ?? -1, caption } }
                    : {})}
                />
              ))}
            </ol>
            <ToolsOffered tools={state.row.tools} />
            <Receipt index={index} i={i} status={state.http} />
          </div>
        )}
        {state.status !== "ready" && <Receipt index={index} i={i} />}
      </div>
    </aside>
  );
}

function ToolsOffered({ tools }: { tools: string }) {
  const list = offeredTools(tools);
  if (list.length === 0) return null;
  return (
    <details className="tools-offered">
      <summary>
        Tools offered <span className="num">{list.length}</span>
      </summary>
      <ul>
        {list.map((tool) => (
          <li key={tool.name}>
            <span className="mono">{tool.name}</span>
            {tool.description && <span className="soft"> {tool.description}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
