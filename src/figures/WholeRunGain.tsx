import { useId, useMemo, useRef, useState } from "react";

import { PREP_SHARE, SPEED_DETAIL, median, wholeRunGain } from "@/data/speed";
import { useWidth } from "@/lib/hooks";

import type { FigureProps } from "./registry";

const HEIGHT = 210;
const M = { top: 16, right: 14, bottom: 30, left: 44 };
const P_MIN = 0.001;
const P_MAX = 1;
const STEPS = 400; // slider resolution

const toP = (v: number) => P_MIN * (P_MAX / P_MIN) ** (v / STEPS);
const toV = (p: number) => (Math.log(p / P_MIN) / Math.log(P_MAX / P_MIN)) * STEPS;

const pct = (p: number) => `${p < 0.01 ? (p * 100).toFixed(1) : Math.round(p * 100)}%`;
const times = (g: number) => `${g < 1.1 ? g.toFixed(3) : g.toFixed(2)}×`;

/**
 * The organizers' whole-run score, gain = 1 / (1 - p + p / s): how much a phase speedup is worth
 * depends on the share of the run the phase takes. The reader moves p; s is this entry's speedup.
 */
export function WholeRunGain({ title, slug }: FigureProps & { slug: string }) {
  const entry = SPEED_DETAIL.find((d) => d.slug === slug) ?? SPEED_DETAIL[0]!;
  const s = Number(median(entry.jobs).toFixed(2));
  const [v, setV] = useState(() => Math.round(toV(PREP_SHARE)));
  const p = toP(v);
  const gain = wholeRunGain(p, s);
  const ceiling = 1 / (1 - p);

  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 936;
  const id = useId();

  const x = (pp: number) =>
    M.left + (Math.log(pp / P_MIN) / Math.log(P_MAX / P_MIN)) * (width - M.left - M.right);
  const y = (g: number) => M.top + (1 - (g - 1) / (s - 1)) * (HEIGHT - M.top - M.bottom);

  const curve = useMemo(() => {
    const pts: string[] = [];
    // The x axis is logarithmic and the samples are evenly spaced on it, so x is exact without
    // a log. y still goes through `**`, which can differ in the last bit between the server's
    // engine and the browser's; the path is marked as allowed to differ by that rounding.
    const left = M.left;
    const span = width - M.left - M.right;
    for (let i = 0; i <= 120; i++) {
      const pp = P_MIN * (P_MAX / P_MIN) ** (i / 120);
      const px = left + (i / 120) * span;
      pts.push(`${i ? "L" : "M"}${px.toFixed(1)} ${y(wholeRunGain(pp, s)).toFixed(1)}`);
    }
    return pts.join("");
    // x and y depend only on width and s.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, s]);

  const xTicks = [0.001, 0.01, 0.1, 1];
  const yTicks = [1, 2, 4, 6, 8].filter((t) => t <= s);

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· gain = 1 / (1 − p + p / s), s = {s}</span>
        </div>
      </div>

      <div className="readout">
        <span className="n" style={{ minWidth: "5.4ch" }}>
          {times(gain)}
        </span>
        <span className="of">faster for the whole run, if data prep is {pct(p)} of it</span>
      </div>

      <div className="wg" ref={box}>
        <svg viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          {yTicks.map((t) => (
            <g key={t} className="lc-grid">
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end">
                {t}×
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text
              key={t}
              className="lc-x"
              x={x(t)}
              y={HEIGHT - 8}
              textAnchor={t === 1 ? "end" : t === 0.001 ? "start" : "middle"}
            >
              {pct(t)}
            </text>
          ))}
          <line
            className="wg-est"
            x1={x(PREP_SHARE)}
            x2={x(PREP_SHARE)}
            y1={M.top}
            y2={HEIGHT - M.bottom}
          />
          <text className="wg-est-t" x={x(PREP_SHARE) + 6} y={M.top + 10}>
            my estimate, {pct(PREP_SHARE)}
          </text>
          <path className="wg-curve" d={curve} suppressHydrationWarning />
          <line className="wg-now" x1={x(p)} x2={x(p)} y1={y(gain)} y2={HEIGHT - M.bottom} />
          <circle className="wg-dot" cx={x(p)} cy={y(gain)} r={4.5} />
        </svg>
        <label className="wg-slider" htmlFor={id}>
          <span>Share of the run that data prep takes</span>
          <input
            id={id}
            type="range"
            min={0}
            max={STEPS}
            value={v}
            onChange={(e) => setV(Number(e.target.value))}
            aria-valuetext={`${pct(p)}: the whole run is ${times(gain)} faster`}
          />
        </label>
      </div>

      <p className="nl-note" aria-live="polite">
        {p > 0.995
          ? `If data prep were the whole run, the whole run would be ${s}× faster.`
          : `At ${pct(p)}, ${s}× on data prep makes the whole run ${times(gain)} faster. Even infinitely fast data prep would give ${times(ceiling)}.`}
      </p>
    </div>
  );
}
