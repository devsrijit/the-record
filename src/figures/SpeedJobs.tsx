import { useState, type ReactNode } from "react";

import { Segmented } from "@/components/Segmented";
import { MUSE_SPARK_OPEN, SPEED_DETAIL, median, type SpeedSlug } from "@/data/speed";

import type { FigureProps } from "./registry";

const fx = (v: number) => `${v.toFixed(2)}×`;
const spread = (jobs: readonly number[]) => Math.max(...jobs) - Math.min(...jobs);

/** Model names short enough for the name column on a phone. */
const SHORT: Record<SpeedSlug, string> = {
  "opt-hf": "Qwen3-4B",
  "opt-nemotron": "Nemotron",
  "opt-mistral": "Mistral",
  "opt-gpt-oss": "gpt-oss",
  "opt-meta": "Glimmer",
};

/**
 * A shared value scale for the rows of one figure. `at` is a CSS percentage of the plot width,
 * so the marks need no measuring and the server HTML is already in place.
 */
function scale(lo: number, hi: number) {
  return {
    at: (v: number) => `${(((v - lo) / (hi - lo)) * 100).toFixed(3)}%`,
    span: (a: number, b: number) => `${(((b - a) / (hi - lo)) * 100).toFixed(3)}%`,
  };
}

/** The gridlines inside one row's plot. Rows sit flush, so the lines run unbroken down the figure. */
function Grid({ ticks, at }: { ticks: readonly number[]; at: (v: number) => string }) {
  return (
    <>
      {ticks.map((t) => (
        <i key={t} className="dr-grid" style={{ left: at(t) }} />
      ))}
    </>
  );
}

/** The tick labels under the rows, on the same columns as the plot. */
function Axis({
  ticks,
  at,
  fmt,
}: {
  ticks: readonly number[];
  at: (v: number) => string;
  fmt: (v: number) => string;
}) {
  return (
    <div className="dr-axis" aria-hidden="true">
      <span />
      <span className="dr-plot">
        {ticks.map((t) => (
          <span key={t} style={{ left: at(t) }}>
            {fmt(t)}
          </span>
        ))}
      </span>
      <span />
    </div>
  );
}

/** One row: the name, the plot (hidden from screen readers, who get `said`), the value. */
function Row({
  name,
  short,
  focus,
  said,
  value,
  children,
}: {
  name: string;
  short?: string;
  focus?: boolean | undefined;
  said: string;
  value?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="dr-row" data-focus={focus || undefined}>
      <span className="dr-name">
        {short ? (
          <>
            <span className="long">{name}</span>
            <span className="short">{short}</span>
          </>
        ) : (
          name
        )}
      </span>
      <span className="dr-plot" aria-hidden="true">
        {children}
      </span>
      <span className="dr-val" aria-hidden="true">
        {value}
      </span>
      <span className="sr-only">{said}</span>
    </li>
  );
}

/** A mark placed by a wrapper that spans the plot, so a change of value moves it by transform. */
function Mark({ at, className, title }: { at: string; className: string; title?: string }) {
  return (
    <span className="dr-pos" style={{ transform: `translateX(${at})` }}>
      <i className={className} title={title} />
    </span>
  );
}

// ---------- opt-gpt-oss: every entry's three jobs ----------

/** Three independent jobs per entry, the median marked: how far apart the jobs landed. */
export function JobSpread({ title, focus }: FigureProps & { focus: SpeedSlug }) {
  const { at, span } = scale(7, 10);
  const ticks = [7, 8, 9, 10];
  const mine = SPEED_DETAIL.find((r) => r.slug === focus)!;
  const tightest = [...SPEED_DETAIL].sort((a, b) => spread(a.jobs) - spread(b.jobs))[0]!;

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· data prep speedup, 3 jobs each</span>
        </div>
        <div className="dr-key" aria-hidden="true">
          <span>
            <i className="dr-job" /> one job
          </span>
          <span>
            <i className="dr-med" /> median, reported
          </span>
        </div>
      </div>
      <div className="pl-readout">
        <span className="pl-n">{fx(median(mine.jobs))}</span>
        <span className="pl-claim">
          {mine.model}&apos;s three jobs landed within <b>{spread(mine.jobs).toFixed(3)}</b> of each
          other{tightest.slug === focus ? ", the tightest of the five" : ""}
        </span>
      </div>

      <ol className="dr" aria-label="Each entry's three jobs and the median">
        {SPEED_DETAIL.map((r) => {
          const lo = Math.min(...r.jobs);
          const hi = Math.max(...r.jobs);
          const m = median(r.jobs);
          return (
            <Row
              key={r.slug}
              name={r.model}
              short={SHORT[r.slug]}
              focus={r.slug === focus}
              value={fx(m)}
              said={`${r.model}: jobs ${r.jobs.map((j) => j.toFixed(3)).join(", ")}; median ${fx(m)}.`}
            >
              <Grid ticks={ticks} at={at} />
              <i className="dr-range" style={{ left: at(lo), width: span(lo, hi) }} />
              {r.jobs.map((j, k) => (
                <Mark
                  key={k}
                  at={at(j)}
                  className="dr-job"
                  title={`job ${k + 1}: ${j.toFixed(3)}×`}
                />
              ))}
              <Mark at={at(m)} className="dr-med" title={`median: ${fx(m)}`} />
            </Row>
          );
        })}
      </ol>
      <Axis ticks={ticks} at={at} fmt={(t) => `${t}×`} />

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

/** Three jobs, three ways to pick a number: the best, the mean, and the median the entry uses. */
export function MedianRule({ title }: FigureProps) {
  const [key, setKey] = useState<MetaKey>("glimmer");
  const row = META.find((r) => r.key === key)!;
  const jobs = row.jobs;
  const best = Math.max(...jobs);
  const mean = jobs.reduce((a, b) => a + b, 0) / jobs.length;
  const med = median(jobs);
  const { at } = scale(7, 9);
  const ticks = [7, 7.5, 8, 8.5, 9];
  const rules = [
    { name: "Best job", v: best },
    { name: "Mean", v: mean },
    { name: "Median, reported", v: med, focus: true },
  ];

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· data prep speedup, 3 jobs</span>
        </div>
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
      <div className="pl-readout">
        <span className="pl-n">{fx(med)}</span>
        <span className="pl-claim">
          reported; the best job alone would have said <b>{fx(best)}</b>
        </span>
      </div>

      <ol className="dr" aria-label={`${row.model}: the three jobs and three ways to sum them up`}>
        <Row
          name="The three jobs"
          said={`The three jobs: ${jobs.map((j) => j.toFixed(3)).join(", ")}.`}
          value={<span className="dr-dim">{jobs.length} jobs</span>}
        >
          <Grid ticks={ticks} at={at} />
          {jobs.map((j, k) => (
            <Mark key={k} at={at(j)} className="dr-job" title={`job ${k + 1}: ${j.toFixed(3)}×`} />
          ))}
        </Row>
        {rules.map((r) => (
          <Row
            key={r.name}
            name={r.name}
            focus={r.focus}
            value={fx(r.v)}
            said={`${r.name}: ${fx(r.v)}.`}
          >
            <Grid ticks={ticks} at={at} />
            <Mark at={at(r.v)} className="dr-med" />
          </Row>
        ))}
      </ol>
      <Axis ticks={ticks} at={at} fmt={(t) => `${t.toFixed(1)}×`} />

      <p className="nl-note">
        {`${row.model}: the three jobs gave ${jobs.map((j) => j.toFixed(3)).join(", ")}. One job ran fast; the median does not move with it, the mean and the best do.`}
      </p>
    </div>
  );
}

// ---------- opt-mistral: same change, different tokenizers ----------

/** Data prep and text tokenization speedups per model: the tokenizer moves the second far more. */
export function TokenizerSpread({ title, focus }: FigureProps & { focus: SpeedSlug }) {
  const { at } = scale(0, 10);
  const ticks = [0, 2, 4, 6, 8, 10];
  const mine = SPEED_DETAIL.find((r) => r.slug === focus)!;
  const tok = SPEED_DETAIL.map((r) => r.tokenization);

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· speedup against Halo 1.3.0, 16 CPUs</span>
        </div>
        <div className="dr-key" aria-hidden="true">
          <span>
            <i className="dr-bar" data-kind="prep" /> data prep
          </span>
          <span>
            <i className="dr-bar" data-kind="tok" /> text tokenization
          </span>
        </div>
      </div>
      <div className="pl-readout">
        <span className="pl-n">{fx(mine.tokenization)}</span>
        <span className="pl-claim">
          tokenization on {mine.model}; the five models range from <b>{fx(Math.min(...tok))}</b> to{" "}
          <b>{fx(Math.max(...tok))}</b>
        </span>
      </div>

      <ol
        className="dr"
        data-kind="bars"
        aria-label="Data prep and text tokenization speedup per model"
      >
        {SPEED_DETAIL.map((r) => {
          const prep = median(r.jobs);
          return (
            <Row
              key={r.slug}
              name={r.model}
              short={SHORT[r.slug]}
              focus={r.slug === focus}
              said={`${r.model}: data prep ${fx(prep)}, text tokenization ${fx(r.tokenization)}.`}
              value={
                <>
                  <span className="dr-dim">{fx(prep)}</span>
                  <span>{fx(r.tokenization)}</span>
                </>
              }
            >
              <Grid ticks={ticks} at={at} />
              <i className="dr-bar" data-kind="prep" style={{ width: at(prep) }} />
              <i className="dr-bar" data-kind="tok" style={{ width: at(r.tokenization) }} />
            </Row>
          );
        })}
      </ol>
      <Axis ticks={ticks} at={at} fmt={(t) => `${t}×`} />

      <p className="nl-note">
        The same change runs on every model, and each model has its own tokenizer. Data prep
        speedups range from 7.25 to 9.34 times; text tokenization alone ranges from 5.09 to 7.54
        times.
      </p>
    </div>
  );
}
