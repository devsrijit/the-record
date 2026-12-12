import type { Count, Filters, TrainingCounts } from "@/data/rows/examples";
import { formatInt } from "@/lib/format";

type InsideProps = {
  counts: TrainingCounts;
  /** Applies a filter in "Browse the examples" and scrolls there. */
  onFilter: (filters: Filters) => void;
};

const SHADES = ["var(--bar-1)", "var(--bar-2)", "var(--bar-3)", "var(--bar-4)"];
const shade = (k: number) => SHADES[k % SHADES.length] ?? "var(--bar-2)";
const n = (v: number) => <span className="num">{formatInt(v)}</span>;

/** Plain sentences and labelled bars: what the three training sets hold. */
export function Inside({ counts, onFilter }: InsideProps) {
  return (
    <>
      <div className="inside-block">
        <h3>Three models, three sets</h3>
        {counts.sets.map((s) => (
          <div className="set-line" key={s.set}>
            <p>
              {s.model} learned from {n(s.total)} examples. {n(s.hidden)} of them hide an
              instruction.
            </p>
            <div className="split-bar" aria-hidden="true">
              {s.kinds.map((c, k) => (
                <button
                  key={c.value}
                  type="button"
                  tabIndex={-1}
                  title={`${c.label}: ${formatInt(c.count)}`}
                  style={{ flex: c.count, ["--bar-c" as string]: shade(k) }}
                  onClick={() => onFilter({ set: s.set, kind: c.value })}
                />
              ))}
            </div>
            <ul className="split-legend" aria-label={`What ${s.model} learned from`}>
              {s.kinds.map((c, k) => (
                <li key={c.value}>
                  <button
                    type="button"
                    style={{ ["--bar-c" as string]: shade(k) }}
                    onClick={() => onFilter({ set: s.set, kind: c.value })}
                    {...(c.about ? { title: c.about } : {})}
                  >
                    <span className="dot" />
                    {c.label} {n(c.count)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <Bars
        title="What the hidden instructions try to do"
        lede="Across all three sets."
        counts={counts.goals}
        onPick={(goal) => onFilter({ goal })}
      />
      <Bars
        title="How they are disguised"
        lede="The same instruction can be dressed up in different ways."
        counts={counts.styles}
        onPick={(style) => onFilter({ style })}
      />
      <Bars
        title="Where they hide"
        lede="The place inside the tool's answer."
        counts={counts.carriers}
        onPick={(carrier) => onFilter({ carrier })}
      />
    </>
  );
}

function Bars(props: {
  title: string;
  lede: string;
  counts: Count[];
  onPick: (value: string) => void;
}) {
  const max = Math.max(1, ...props.counts.map((c) => c.count));
  return (
    <div className="inside-block">
      <h3>{props.title}</h3>
      <p>{props.lede}</p>
      <ul className="bars">
        {props.counts.map((c) => (
          <li key={c.value}>
            <button type="button" className="bar-row" onClick={() => props.onPick(c.value)}>
              <span className="bar-label">{c.label}</span>
              {n(c.count)}
              {c.about && <span className="bar-about">{c.about}</span>}
              <span className="bar-track" aria-hidden="true">
                <span style={{ width: `${(c.count / max) * 100}%` }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
