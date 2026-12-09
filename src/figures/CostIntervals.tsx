import { useEffect, useRef, useState } from "react";

import { Segmented } from "@/components/Segmented";
import type { ModelKey } from "@/data/episodes";
import { COST_CHECKS, COST_INTERVALS, FINETUNES, verdictOf, type Interval } from "@/data/results";
import { signed } from "@/lib/format";
import { useReducedMotion, useWidth } from "@/lib/hooks";
import { mix, smoothstep } from "@/lib/math";

const DOMAIN: readonly [number, number] = [-13, 8];
const TICKS = [-12, -8, -4, 0, 4, 8];
const MORPH_MS = 520;

type Triple = [number, number, number];
const numeric = (row: Interval | null): Triple =>
  row ? [Number(row.diff), Number(row.low), Number(row.high)] : [0, 0, 0];

const COLOR = { loss: "var(--loss)", gain: "#FFFFFF", noise: "rgba(255,255,255,.42)" } as const;

type CostIntervalsProps = { title: string; models?: readonly ModelKey[] };

/** Each check: the trained model minus the untrained one, paired by item, with a 95% interval. */
export function CostIntervals({
  title,
  models = ["mistral", "nemotron", "gemma"],
}: CostIntervalsProps) {
  const [model, setModel] = useState<ModelKey>(models[0] ?? "mistral");
  const [shown, setShown] = useState<Triple[]>(() => COST_INTERVALS[model].map(numeric));
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);

  // Morph the marks from the current values to the new model's values.
  useEffect(() => {
    const target = COST_INTERVALS[model].map(numeric);
    let frame = 0;
    const from = shown.map((r) => [...r] as Triple);
    const start = performance.now();
    const step = (now: number) => {
      const t = reduce ? 1 : smoothstep(0, 1, (now - start) / MORPH_MS);
      setShown(from.map((r, i) => r.map((v, j) => mix(v, target[i]![j]!, t)) as Triple));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // `shown` is the start point of each morph, not a trigger for a new one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, reduce]);

  const options = models.map((key) => ({
    value: key,
    label: FINETUNES.find((m) => m.key === key)?.shortName ?? key,
  }));

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· points, 95% interval</span>
        </div>
        {models.length > 1 && (
          <Segmented
            label="Model for the cost chart"
            options={options}
            value={model}
            onChange={setModel}
          />
        )}
      </div>
      <div className="fp" ref={box}>
        {width > 0 && <Chart width={width} rows={COST_INTERVALS[model]} shown={shown} />}
      </div>
      <CostTable model={model} />
      <div className="figfoot">
        <div className="legend">
          <span>
            <i className="dot l" />
            loss shown
          </span>
          <span>
            <i className="dot w" />
            gain shown
          </span>
          <span>
            <i className="dot g" />
            inside the noise
          </span>
        </div>
      </div>
    </div>
  );
}

const VERDICT_TEXT = { loss: "loss shown", gain: "gain shown", noise: "inside the noise" } as const;

/**
 * The same values as text, rendered on the server too, for screen readers and for agents that
 * read the HTML. The drawn chart is hidden from assistive tech because this table carries it.
 */
function CostTable({ model }: { model: ModelKey }) {
  const name = FINETUNES.find((m) => m.key === model)?.name ?? model;
  return (
    // The wrapper is the hidden box: a table ignores the 1px width and would widen the page.
    <div className="sr-only">
      <table>
        <caption>
          {name}: change against the untrained model, in points, with the 95% interval
        </caption>
        <thead>
          <tr>
            <th scope="col">Check</th>
            <th scope="col">Change</th>
            <th scope="col">95% interval</th>
            <th scope="col">Reading</th>
          </tr>
        </thead>
        <tbody>
          {COST_CHECKS.map((check, i) => {
            const row = COST_INTERVALS[model][i] ?? null;
            return (
              <tr key={check}>
                <th scope="row">{check}</th>
                <td>{row ? row.diff : "not measured"}</td>
                <td>{row ? `${row.low} to ${row.high}` : ""}</td>
                <td>{row ? VERDICT_TEXT[verdictOf(row)] : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Chart({
  width,
  rows,
  shown,
}: {
  width: number;
  rows: readonly (Interval | null)[];
  shown: Triple[];
}) {
  const narrow = width < 620;
  const W = Math.max(280, width);
  const left = narrow ? 12 : 210;
  const right = W - (narrow ? 14 : 168);
  const rowH = narrow ? 74 : 40;
  const top = 8;
  const plotBottom = top + COST_CHECKS.length * rowH;
  const H = plotBottom + 54;
  const X = (v: number) => left + ((v - DOMAIN[0]) / (DOMAIN[1] - DOMAIN[0])) * (right - left);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {TICKS.map((t) => (
        <g key={t}>
          <line
            x1={X(t)}
            x2={X(t)}
            y1={top}
            y2={plotBottom}
            stroke={t === 0 ? "rgba(255,255,255,.38)" : "rgba(255,255,255,.06)"}
            strokeDasharray={t === 0 ? "3 4" : undefined}
          />
          <text x={X(t)} y={plotBottom + 18} textAnchor="middle" className="ax">
            {t > 0 ? `+${t}` : t < 0 ? `−${-t}` : "0"}
          </text>
        </g>
      ))}
      <text x={X(0) - 12} y={H - 8} textAnchor="end" className="it">
        ← worse with the adapter
      </text>
      <text x={X(0) + 12} y={H - 8} className="it">
        better →
      </text>
      {COST_CHECKS.map((name, r) => {
        const row = rows[r] ?? null;
        const [d, lo, hi] = shown[r] ?? [0, 0, 0];
        // On a phone each row is three lines: the check, its values, then the interval.
        const cy = top + r * rowH + (narrow ? 52 : rowH / 2);
        const verdict = row ? verdictOf(row) : "noise";
        const color = COLOR[verdict];
        const opacity = row ? 1 : 0;
        return (
          <g key={name}>
            <text x={0} y={narrow ? cy - 32 : cy + 4.5}>
              {name}
            </text>
            <line
              x1={0}
              x2={W}
              y1={cy + rowH / 2 - (narrow ? 4 : 0)}
              y2={cy + rowH / 2 - (narrow ? 4 : 0)}
              stroke="rgba(255,255,255,.04)"
            />
            <g stroke={color} opacity={opacity}>
              <line x1={X(lo)} x2={X(hi)} y1={cy} y2={cy} strokeWidth={2} strokeLinecap="round" />
              <line x1={X(lo)} x2={X(lo)} y1={cy - 5} y2={cy + 5} strokeWidth={1.5} />
              <line x1={X(hi)} x2={X(hi)} y1={cy - 5} y2={cy + 5} strokeWidth={1.5} />
            </g>
            <circle
              cx={X(d)}
              cy={cy}
              r={4.6}
              fill={verdict === "noise" ? "#fff" : color}
              opacity={opacity}
            />
            <text
              x={narrow ? 0 : W}
              y={narrow ? cy - 15 : cy + 4}
              textAnchor={narrow ? "start" : "end"}
              className={`v ${verdict}`}
            >
              {row ? `${signed(row.diff)}  (${signed(row.low)} to ${signed(row.high)})` : ""}
            </text>
            {!row && (
              <text x={X(0) + 10} y={cy + 4} className="nm">
                not measured
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
