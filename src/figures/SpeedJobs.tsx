import { useRef, useState } from "react";

import { Segmented } from "@/components/Segmented";
import { MUSE_SPARK_OPEN, SPEED_DETAIL, median, type SpeedSlug } from "@/data/speed";
import { useWidth } from "@/lib/hooks";

import type { FigureProps } from "./registry";

const fx = (v: number) => `${v.toFixed(2)}×`;
const spread = (jobs: readonly number[]) => Math.max(...jobs) - Math.min(...jobs);

/** A horizontal speedup axis shared by the job figures. */
/** Model names short enough for the 92px name column on a phone. */
const SHORT: Record<SpeedSlug, string> = {
  "opt-hf": "Qwen3-4B",
  "opt-nemotron": "Nemotron",
  "opt-mistral": "Mistral",
  "opt-gpt-oss": "gpt-oss",
  "opt-meta": "Glimmer",
};

/**
 * A horizontal value axis. `names` reserves a left column for row names. On narrow screens the
 * right side keeps room for a value label such as "9.34×" at the end of the longest mark.
 */
function useAxis(lo: number, hi: number, { names = true } = {}) {
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 936;
  const narrow = width < 560;
  const left = names ? (narrow ? 92 : 168) : 12;
  const right = narrow ? 40 : 16;
  const x = (v: number) => left + ((v - lo) / (hi - lo)) * (width - left - right);
  return { box, width, left, x };
}

// ---------- opt-gpt-oss: every entry's three jobs ----------

/** Three independent jobs per entry, the median ringed: how far apart the jobs landed. */
export function JobSpread({ title, focus }: FigureProps & { focus: SpeedSlug }) {
  const { box, width, x } = useAxis(7, 10);
  const rows = SPEED_DETAIL;
  const ROW = 34;
  const height = rows.length * ROW + 30;
  const mine = rows.find((r) => r.slug === focus)!;
  const tightest = [...rows].sort((a, b) => spread(a.jobs) - spread(b.jobs))[0]!;

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· data prep speedup, 3 jobs each, median ringed</span>
        </div>
      </div>
      <div className="readout">
        <span className="n">{spread(mine.jobs).toFixed(3)}</span>
        <span className="of">
          between this entry&apos;s fastest and slowest job
          {tightest.slug === focus ? ", the tightest of the five" : ""}
        </span>
      </div>
      <div className="js" ref={box}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          {[7, 8, 9, 10].map((t) => (
            <g key={t} className="lc-grid">
              <line x1={x(t)} x2={x(t)} y1={4} y2={height - 26} />
              <text x={x(t)} y={height - 8} textAnchor="middle">
                {t}×
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const cy = i * ROW + ROW / 2 + 4;
            const m = median(r.jobs);
            return (
              <g key={r.slug} className="js-row" data-focus={r.slug === focus}>
                <text className="js-name" x={0} y={cy + 4}>
                  {width < 560 ? SHORT[r.slug] : r.model}
                </text>
                <line
                  className="js-range"
                  x1={x(Math.min(...r.jobs))}
                  x2={x(Math.max(...r.jobs))}
                  y1={cy}
                  y2={cy}
                />
                {r.jobs.map((j, k) => (
                  <circle key={k} className="js-job" cx={x(j)} cy={cy} r={3.5} />
                ))}
                <circle className="js-median" cx={x(m)} cy={cy} r={7.5} />
                <text className="js-val" x={x(Math.max(...r.jobs)) + 14} y={cy + 4}>
                  {fx(m)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="nl-note">
        {`${mine.model}: ${mine.jobs.map((j) => j.toFixed(3)).join(", ")}. The entry reports the median, ${fx(median(mine.jobs))}. The rule was set before the second and third jobs ran.`}
      </p>
    </div>
  );
}

// ---------- opt-meta: what each rule would have reported ----------

const GLIMMER = SPEED_DETAIL.find((d) => d.slug === "opt-meta")!;
const META = [
  { key: "glimmer", model: GLIMMER.model, jobs: GLIMMER.jobs },
  { key: "spark", model: MUSE_SPARK_OPEN.model, jobs: MUSE_SPARK_OPEN.jobs },
] as const;
type MetaKey = (typeof META)[number]["key"];

/** A label near either edge grows inward, so it never runs into the frame. */
const anchorAt = (px: number, width: number) =>
  px < 90 ? "start" : px > width - 90 ? "end" : "middle";

/** Three jobs, three ways to pick a number: the best, the mean, and the median the entry uses. */
export function MedianRule({ title }: FigureProps) {
  const [key, setKey] = useState<MetaKey>("glimmer");
  const row = META.find((r) => r.key === key)!;
  const jobs = row.jobs;
  const best = Math.max(...jobs);
  const mean = jobs.reduce((a, b) => a + b, 0) / jobs.length;
  const med = median(jobs);
  const { box, width, x } = useAxis(7, 9, { names: false });
  const height = 150;
  const base = 108;
  const marks = [
    { label: "best job", v: best, lane: 0 },
    { label: "mean", v: mean, lane: 1 },
    { label: "median, reported", v: med, lane: 2 },
  ];

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· data prep speedup, 3 jobs</span>
        </div>
        <div className="controls">
          <Segmented
            label="Model"
            value={key}
            onChange={setKey}
            options={[
              { value: "glimmer", label: "Muse Glimmer 30B" },
              { value: "spark", label: "Muse Spark Open" },
            ]}
          />
        </div>
      </div>
      <div className="readout">
        <span className="n">{fx(med)}</span>
        <span className="of">reported; the best job alone would have said {fx(best)}</span>
      </div>
      <div className="mr" ref={box}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <line className="mr-axis" x1={x(7)} x2={x(9)} y1={base} y2={base} />
          {[7, 7.5, 8, 8.5, 9].map((t) => (
            <text key={t} className="lc-x" x={x(t)} y={base + 24} textAnchor="middle">
              {t.toFixed(1)}×
            </text>
          ))}
          {jobs.map((j, k) => (
            <circle
              key={k}
              className="mr-job"
              cx={0}
              cy={base}
              r={5}
              style={{ transform: `translateX(${x(j)}px)` }}
            />
          ))}
          {marks.map((m) => (
            <g
              key={m.label}
              className="mr-mark"
              data-reported={m.lane === 2}
              style={{ transform: `translateX(${x(m.v)}px)` }}
            >
              <line x1={0} x2={0} y1={20 + m.lane * 26} y2={base - 8} />
              <text x={0} y={14 + m.lane * 26} textAnchor={anchorAt(x(m.v), width)}>
                {m.label} {fx(m.v)}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="nl-note">
        {`${row.model}: the three jobs gave ${jobs.map((j) => j.toFixed(3)).join(", ")}. One job ran fast; the median does not move with it, the mean and the best do.`}
      </p>
    </div>
  );
}

// ---------- opt-mistral: same change, different tokenizers ----------

/** Data prep and text tokenization speedups per model: the tokenizer moves the second far more. */
export function TokenizerSpread({ title, focus }: FigureProps & { focus: SpeedSlug }) {
  const rows = SPEED_DETAIL;
  const { box, width, x } = useAxis(0, 10);
  const ROW = 44;
  const height = rows.length * ROW + 28;
  const mine = rows.find((r) => r.slug === focus)!;
  const tok = rows.map((r) => r.tokenization);

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· speedup against Halo 1.3.0, 16 CPUs</span>
        </div>
        <div className="legend" aria-hidden="true">
          <span>
            <i className="ts-key prep" /> data prep
          </span>
          <span>
            <i className="ts-key tok" /> text tokenization
          </span>
        </div>
      </div>
      <div className="readout">
        <span className="n">{fx(mine.tokenization)}</span>
        <span className="of">
          tokenization on {mine.model}; the five models range from {fx(Math.min(...tok))} to{" "}
          {fx(Math.max(...tok))}
        </span>
      </div>
      <div className="ts" ref={box}>
        <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          {[0, 2, 4, 6, 8, 10].map((t) => (
            <g key={t} className="lc-grid">
              <line x1={x(t)} x2={x(t)} y1={0} y2={height - 24} />
              <text x={x(t)} y={height - 6} textAnchor="middle">
                {t}×
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const top = i * ROW + 6;
            const prep = median(r.jobs);
            return (
              <g key={r.slug} className="ts-row" data-focus={r.slug === focus}>
                <text className="js-name" x={0} y={top + 17}>
                  {width < 560 ? SHORT[r.slug] : r.model}
                </text>
                <rect
                  className="ts-bar prep"
                  x={x(0)}
                  y={top}
                  width={x(prep) - x(0)}
                  height={12}
                  rx={3}
                />
                <rect
                  className="ts-bar tok"
                  x={x(0)}
                  y={top + 16}
                  width={x(r.tokenization) - x(0)}
                  height={12}
                  rx={3}
                />
                <text className="js-val" x={x(prep) + 8} y={top + 10}>
                  {fx(prep)}
                </text>
                <text className="js-val" x={x(r.tokenization) + 8} y={top + 26}>
                  {fx(r.tokenization)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className="nl-note">
        The same change runs on every model, and each model has its own tokenizer. Data prep
        speedups range from 7.25 to 9.34 times; text tokenization alone ranges from 5.09 to 7.54
        times.
      </p>
    </div>
  );
}
