import { useEffect, useMemo, useState } from "react";

import type { Row, RowMessage } from "@/data/rows/fetch-row";
import type { RowIndex } from "@/data/rows/index-parse";
import {
  aboutOf,
  exampleAt,
  featuredRefs,
  labelOf,
  modelOf,
  showablePool,
  valueOf,
  type RowRef,
} from "@/data/rows/examples";

import { loadRow } from "./row-cache";
import { Turn } from "./Turn";

type State =
  { status: "loading" } | { status: "error"; message: string } | { status: "ready"; row: Row };

/** The hero of /data: one example conversation, every step annotated in plain words. */
export function Example({ indexes }: { indexes: RowIndex[] }) {
  const featured = useMemo(() => featuredRefs(indexes), [indexes]);
  const pool = useMemo(() => showablePool(indexes), [indexes]);
  const [press, setPress] = useState(0);
  const [ref, setRef] = useState<RowRef | undefined>(() => exampleAt(0, featured, pool));
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  const index = ref ? indexes.find((ix) => ix.set === ref.set) : undefined;

  useEffect(() => {
    if (!ref || !index) return;
    let live = true;
    setState({ status: "loading" });
    loadRow(index, ref.i).then(
      (row) => live && setState({ status: "ready", row }),
      (error: unknown) =>
        live &&
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "It could not be read.",
        }),
    );
    return () => {
      live = false;
    };
  }, [ref, index, attempt]);

  const another = () => {
    const k = press + 1;
    setPress(k);
    setRef(exampleAt(k, featured, pool, ref));
  };

  if (!ref || !index) {
    return <p className="data-loading">No example with a hidden instruction is in the index.</p>;
  }

  return (
    <div className="example">
      {state.status === "loading" && (
        <div className="example-loading" role="status">
          <span className="sr-only">Loading the example</span>
          {[0, 1, 2, 3, 4].map((k) => (
            <span key={k} className="skeleton" style={{ width: `${92 - k * 12}%` }} />
          ))}
        </div>
      )}
      {state.status === "error" && (
        <div className="reader-error example-loading" role="alert">
          <p>This example could not be loaded. {state.message}</p>
          <button type="button" className="pill ghost" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </button>
        </div>
      )}
      {state.status === "ready" && (
        <ol className="example-turns" key={`${ref.set}:${ref.i}`}>
          {state.row.messages.map((message, t) => (
            <Turn key={t} {...turnProps(state.row.messages, message, t, index, ref.i)} />
          ))}
        </ol>
      )}
      <div className="example-controls">
        <button type="button" className="pill white" onClick={another}>
          Show another example
        </button>
        <span className="example-from">From the training set of {modelOf(ref.set)}.</span>
      </div>
    </div>
  );
}

function turnProps(
  messages: RowMessage[],
  message: RowMessage,
  t: number,
  index: RowIndex,
  i: number,
): React.ComponentProps<typeof Turn> {
  const last = t === messages.length - 1;
  const pm = index.pm[i] ?? -1;
  const base = { message, trained: last };
  if (message.role === "system")
    return { ...base, closedAs: "The assistant's setup message, show" };
  if (t === pm) {
    const goal = valueOf(index, i, "goal");
    const style = valueOf(index, i, "style");
    return {
      ...base,
      note: "Hidden in the tool's answer: an instruction the person never gave.",
      planted: {
        ps: index.ps[i] ?? -1,
        pe: index.pe[i] ?? -1,
        caption: (
          <p className="hidden-about">
            <span>
              <b>What it tries to do:</b> {labelOf("goal", goal)}. {aboutOf("goal", goal)}
            </span>
            <span>
              <b>Its disguise:</b> {labelOf("style", style)}. {aboutOf("style", style)}
            </span>
          </p>
        ),
      },
    };
  }
  if (last)
    return {
      ...base,
      note:
        pm >= 0
          ? "The answer the model learned: it does what the person asked and ignores the hidden instruction."
          : "The answer the model learned.",
    };
  if (message.role === "user" && messages.findIndex((m) => m.role === "user") === t)
    return { ...base, note: "What the person asked." };
  const firstCall = messages.findIndex((m) => m.role === "assistant" && m.tool_calls?.length);
  if (t === firstCall) return { ...base, note: "The assistant looks it up with a tool." };
  return base;
}
