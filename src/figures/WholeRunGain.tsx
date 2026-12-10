import { useId, useState } from "react";

import { PREP_SHARE, SPEED_DETAIL, median, wholeRunGain } from "@/data/speed";

import type { FigureProps } from "./registry";

const P_MIN = 0.001;
const P_MAX = 1;
const STEPS = 400; // slider resolution

const toP = (v: number) => P_MIN * (P_MAX / P_MIN) ** (v / STEPS);
const toV = (p: number) => Math.round((Math.log(p / P_MIN) / Math.log(P_MAX / P_MIN)) * STEPS);

const pct = (p: number) => `${p < 0.01 ? (p * 100).toFixed(1) : Math.round(p * 100)}%`;
const times = (g: number) => `${g < 1.1 ? g.toFixed(3) : g.toFixed(2)}×`;
/** Run time as a share of Halo's: two decimals near 100%, where the differences are small. */
const runPct = (t: number) => `${(t * 100).toFixed(t > 0.9 ? 2 : 1)}%`;

const PRESETS = [
  { p: PREP_SHARE, label: `${pct(PREP_SHARE)}, my estimate` },
  { p: 0.1, label: "10%" },
  { p: 0.5, label: "50%" },
] as const;

/**
 * The organizers' whole-run score, gain = 1 / (1 - p + p / s), drawn as two runs end to end:
 * Halo's, with data prep taking p of it, and the changed one, where only that slice is s times
 * shorter. The reader sets p; s is this entry's speedup.
 */
export function WholeRunGain({ title, slug }: FigureProps & { slug: string }) {
  const entry = SPEED_DETAIL.find((d) => d.slug === slug) ?? SPEED_DETAIL[0]!;
  const s = Number(median(entry.jobs).toFixed(2));
  const [v, setV] = useState(() => toV(PREP_SHARE));
  // Bars glide only after a preset; a drag follows the hand with no lag.
  const [glide, setGlide] = useState(false);
  const p = toP(v);
  const gain = wholeRunGain(p, s);
  const after = 1 - p + p / s;
  const ceiling = 1 / (1 - p);
  const id = useId();

  const lanes = [
    { name: "Halo 1.3.0", prep: p, rest: 1 - p, total: 1 },
    { name: "With my changes", prep: p / s, rest: 1 - p, total: after, mine: true },
  ];

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· gain = 1 / (1 − p + p / s), s = {s}</span>
        </div>
        <div className="dr-key" aria-hidden="true">
          <span>
            <i className="rb-seg" data-kind="prep" /> data prep
          </span>
          <span>
            <i className="rb-seg" data-kind="rest" /> the rest of the run
          </span>
        </div>
      </div>

      <div className="pl-readout">
        <span className="pl-n" style={{ minWidth: "5.4ch" }}>
          {times(gain)}
        </span>
        <span className="pl-claim">
          faster for the whole run, if data prep is <b>{pct(p)}</b> of it
        </span>
      </div>

      <ol
        className="dr"
        data-kind="runs"
        data-glide={glide || undefined}
        aria-label="Run time, end to end"
      >
        {lanes.map((l) => (
          <li key={l.name} className="dr-row" data-focus={l.mine || undefined}>
            <span className="dr-name">{l.name}</span>
            <span className="dr-plot" aria-hidden="true">
              <span className="rb-run">
                <i className="rb-seg" data-kind="prep" style={{ width: `${l.prep * 100}%` }} />
                <i className="rb-seg" data-kind="rest" style={{ width: `${l.rest * 100}%` }} />
              </span>
            </span>
            <span className="dr-val">{runPct(l.total)}</span>
          </li>
        ))}
      </ol>

      <div className="rb-controls">
        <label className="rb-slider" htmlFor={id}>
          <span>Share of the run that data prep takes</span>
          <input
            id={id}
            type="range"
            min={0}
            max={STEPS}
            value={v}
            onChange={(e) => {
              setGlide(false);
              setV(Number(e.target.value));
            }}
            aria-valuetext={`${pct(p)}: the whole run is ${times(gain)} faster`}
          />
        </label>
        <div className="seg" role="group" aria-label="Try a share">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              aria-pressed={v === toV(preset.p)}
              onClick={() => {
                setGlide(true);
                setV(toV(preset.p));
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <p className="nl-note" aria-live="polite">
        {p > 0.995
          ? `If data prep were the whole run, the whole run would be ${s}× faster.`
          : `At ${pct(p)}, ${s}× on data prep makes the whole run ${times(gain)} faster: it takes ${runPct(after)} of Halo's time. Even infinitely fast data prep would give ${times(ceiling)}.`}
      </p>
    </div>
  );
}
