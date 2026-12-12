import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { fetchRowBytes, offeredTools, parseRow, type Row } from "@/data/rows/fetch-row";
import { FACETS, type Facet, type RowIndex } from "@/data/rows/index-parse";
import { aboutOf, labelOf, modelOf, type RowRef } from "@/data/rows/examples";
import { TRAINING_SETS, type SetSlug } from "@/data/training-sets";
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
  /** Every set's copy of this id; a switch shows when there is more than one. */
  copies?: RowRef[];
  onCopy?: (set: SetSlug) => void;
};

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; row: Row; http: number };

/** Plain titles for the categories, in place of the index field names. */
export const FACET_TITLES = {
  kind: "Type",
  source: "From",
  goal: "Tries to",
  style: "Disguise",
  carrier: "Hidden in",
} as const;

/** "Hidden instruction · tries to … · disguised as … · hidden in …". */
export function hiddenCaption(index: RowIndex, i: number): string {
  const v = (f: "goal" | "style" | "carrier") =>
    labelOf(f, index.dict[f][index.facet[f][i] ?? 0] ?? "").toLowerCase();
  return `Hidden instruction · tries to: ${v("goal")} · disguise: ${v("style")} · in: ${v("carrier")}`;
}

/** The chips to show: "from" only when it says more than "type" already does. */
export function shownFacets(index: Pick<RowIndex, "dict" | "facet">, i: number): Facet[] {
  const at = (f: Facet) => index.dict[f][index.facet[f][i] ?? 0] ?? "";
  const kindName = labelOf("kind", at("kind"));
  return FACETS.filter((f) => {
    const value = at(f);
    if (value === "") return false;
    return f !== "source" || at("kind") === "" || labelOf("source", value) !== kindName;
  });
}

/** Set once the reader has explained the copy switch, so the note shows only the first time. */
const COPY_HINT_KEY = "data-copy-hint";

export function Reader(props: ReaderProps) {
  const { index, i, position, selected, read, onRead, onPrev, onNext, onRandom, onClose } = props;
  const copies = props.copies ?? [];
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
  // Switching to another set's copy of the same id keeps the last turn where it was on screen.
  const lastId = useRef(id);
  const keepLast = useRef<number | undefined>(undefined);
  useEffect(() => {
    const controller = new AbortController();
    const el = scroller.current;
    const last = el?.querySelector<HTMLElement>(".turns > .turn:last-child");
    keepLast.current =
      lastId.current === id && el && last ? last.offsetTop - el.scrollTop : undefined;
    lastId.current = id;
    setState({ status: "loading" });
    if (keepLast.current === undefined) el?.scrollTo({ top: 0 });
    fetchRowBytes(index.url, off, len, { signal: controller.signal })
      .then(({ text, status }) => {
        setState({ status: "ready", row: parseRow(text), http: status });
        onReadRef.current(id);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "The example could not be read.",
        });
      });
    return () => controller.abort();
  }, [index.url, off, len, id, attempt]);

  useLayoutEffect(() => {
    if (state.status !== "ready" || keepLast.current === undefined) return;
    const el = scroller.current;
    const last = el?.querySelector<HTMLElement>(".turns > .turn:last-child");
    if (el && last) el.scrollTop = last.offsetTop - keepLast.current;
    keepLast.current = undefined;
  }, [state]);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  // The switch's one quiet line, shown the first time it appears in a session.
  const [copyHint, setCopyHint] = useState(false);
  useEffect(() => {
    if (copies.length < 2) return;
    let first = true;
    try {
      first = sessionStorage.getItem(COPY_HINT_KEY) === null;
      if (first) sessionStorage.setItem(COPY_HINT_KEY, "1");
    } catch {
      // Storage can be blocked; the line then shows on every open.
    }
    if (first) setCopyHint(true);
  }, [copies.length]);

  const set = TRAINING_SETS.find((s) => s.slug === index.set);
  const pm = index.pm[i] ?? -1;
  const caption = hiddenCaption(index, i);

  return (
    <aside className="reader" aria-label={`Example ${id}`}>
      <div className="reader-bar">
        <div className="reader-nav">
          <button type="button" className="pill ghost" onClick={onPrev} aria-keyshortcuts="K">
            Previous
          </button>
          <button type="button" className="pill white" onClick={onRandom} aria-keyshortcuts="R">
            Random example
          </button>
          <button type="button" className="pill ghost" onClick={onNext} aria-keyshortcuts="J">
            Next
          </button>
        </div>
        <span className="read-count">
          read: <span className="num">{formatInt(read)}</span>
        </span>
        <button
          ref={closeRef}
          type="button"
          className="pill ghost icon"
          onClick={onClose}
          aria-label="Close the example"
          aria-keyshortcuts="Escape"
        >
          ×
        </button>
      </div>

      <div className="reader-scroll" ref={scroller}>
        <header className="reader-head">
          <p className="reader-id mono">{id}</p>
          <p className="reader-meta">
            {set?.model ?? index.model} ·{" "}
            {position !== undefined ? (
              <>
                example <span className="num">{formatInt(position)}</span> of{" "}
                <span className="num">{formatInt(selected)}</span>
              </>
            ) : (
              "outside the list below"
            )}
          </p>
          <ul className="chips" aria-label="Categories">
            {shownFacets(index, i).map((facet) => {
              const value = index.dict[facet][index.facet[facet][i] ?? 0] ?? "";
              if (!value) return null;
              const about = aboutOf(facet, value);
              return (
                <li key={facet}>
                  <span className="chip" tabIndex={about ? 0 : undefined} data-about={about}>
                    <span className="chip-facet">{FACET_TITLES[facet]}</span>{" "}
                    {labelOf(facet, value)}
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

        {copies.length > 1 && (
          <>
            <div className="copy-switch" role="group" aria-label="Answer learned by">
              <span>Answer learned by:</span>
              {copies.map((c) => (
                <button
                  key={c.set}
                  type="button"
                  className="fchip"
                  aria-pressed={c.set === index.set}
                  onClick={() => props.onCopy?.(c.set)}
                >
                  {modelOf(c.set)}
                </button>
              ))}
            </div>
            {copyHint && (
              <p className="copy-hint">
                Each model learned its own answer to the same conversation.
              </p>
            )}
          </>
        )}

        {state.status === "loading" && (
          <div className="reader-loading" role="status">
            <span className="sr-only">Loading the example</span>
            {[0, 1, 2, 3].map((k) => (
              <span key={k} className="skeleton" style={{ width: `${88 - k * 14}%` }} />
            ))}
          </div>
        )}

        {state.status === "error" && (
          <div className="reader-error" role="alert">
            <p>This example could not be loaded. {state.message}</p>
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
