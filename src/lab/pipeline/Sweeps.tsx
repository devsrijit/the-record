import { AFTER, BEFORE, PipelineFrame, usePlay } from "./shared";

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
  note: "the kept ones",
  drop: "gone",
};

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

/** Variant a: every pass is one sweep over the same strip of documents. */
export function Sweeps({ title }: { title: string }) {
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
          four sweeps over the data become one; {BEFORE} → <b>{AFTER}</b> rows per second
        </>
      }
    >
      <div className="sw">
        <section className="sw-lane" aria-label="Halo 1.3.0: four passes">
          <header className="sw-head">
            <b>Halo 1.3.0</b>
            <span>4 passes · {BEFORE} rows/s</span>
          </header>
          <ol className="sw-passes">
            {HALO.map((pass, i) => (
              <li className="sw-pass" key={pass.what} style={{ ["--p" as string]: i }}>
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
            <li className="sw-pass" style={{ ["--p" as string]: 0 }}>
              <span className="sw-n">1</span>
              <span className="sw-what">
                {MINE.what}
                <small>one pool of workers, no copy on disk</small>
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
    </PipelineFrame>
  );
}
