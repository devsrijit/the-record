import { AFTER, BEFORE, PipelineFrame, usePlay } from "./shared";

type Node = { text: string; detail?: string; kind?: "end" | "disk"; pass?: number };

const HALO: readonly Node[] = [
  { text: "Raw text", kind: "end" },
  { text: "Tokenize every document", pass: 1 },
  { text: "Tokenized copy on disk", detail: "written out", kind: "disk", pass: 2 },
  { text: "Read it back & filter", pass: 3 },
  { text: "Pack", pass: 4 },
  { text: "Training rows", kind: "end" },
];

const MINE: readonly Node[] = [
  { text: "Raw text", kind: "end" },
  { text: "Choose the rows to keep" },
  { text: "Tokenize only those", detail: "token ids only" },
  { text: "Pack" },
  { text: "Training rows", kind: "end" },
];

function DiskIcon() {
  return (
    <svg className="rt-disk" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <ellipse cx="9" cy="4.5" rx="6" ry="2.2" />
      <path d="M3 4.5v9c0 1.2 2.7 2.2 6 2.2s6-1 6-2.2v-9M3 9c0 1.2 2.7 2.2 6 2.2S15 10.2 15 9" />
    </svg>
  );
}

function Row({ nodes, side, start }: { nodes: readonly Node[]; side: string; start: number }) {
  return (
    <ol className="rt-row" data-side={side}>
      {nodes.map((n, i) => (
        <li
          key={n.text}
          className="rt-node"
          data-kind={n.kind}
          style={{ ["--k" as string]: start + i }}
        >
          {i > 0 && <i className="rt-link" aria-hidden="true" />}
          <span className="rt-box">
            {n.kind === "disk" && <DiskIcon />}
            <span className="rt-text">
              {n.text}
              {n.detail && <small>{n.detail}</small>}
            </span>
            {n.pass && <span className="rt-pass">pass {n.pass}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Variant b: where the data goes. Halo writes a tokenized copy to disk & reads it back. */
export function RoundTrip({ title }: { title: string }) {
  const { ref, state, replay, canReplay } = usePlay();
  return (
    <PipelineFrame
      title={title}
      playRef={ref}
      state={state}
      canReplay={canReplay}
      onReplay={replay}
      claim={
        <>
          the tokenized copy never goes to disk; {BEFORE} → <b>{AFTER}</b> rows per second
        </>
      }
    >
      <div className="rt">
        <section className="rt-lane" aria-label="Halo 1.3.0">
          <header className="sw-head">
            <b>Halo 1.3.0</b>
            <span>4 passes · {BEFORE} rows/s</span>
          </header>
          <Row nodes={HALO} side="halo" start={0} />
        </section>
        <section className="rt-lane" aria-label="With my changes">
          <header className="sw-head">
            <b>With my changes</b>
            <span>1 pass · {AFTER} rows/s</span>
          </header>
          <Row nodes={MINE} side="mine" start={6.5} />
          <div className="rt-bracket" aria-hidden="true">
            <span>one pass · one pool of workers · no copy on disk</span>
          </div>
        </section>
      </div>
    </PipelineFrame>
  );
}
