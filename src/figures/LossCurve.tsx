import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import { NumArrow } from "@/components/NumArrow";
import { RUNS } from "@/data/architecture";
import type { ModelKey } from "@/data/episodes";
import { TRAINING } from "@/data/training.generated";
import { formatInt } from "@/lib/format";
import { useReducedMotion, useSeenOnce, useWidth } from "@/lib/hooks";

import type { FigureProps } from "./registry";

/** Top of the loss axis per run; points above it are drawn as marks at the top edge. */
const Y_MAX: Record<ModelKey, number> = { mistral: 0.35, nemotron: 0.8, gemma: 0.8 };

const HEIGHT = 230;
const M = { top: 30, right: 12, bottom: 30, left: 40 };

const fmtLoss = (v: number) => v.toFixed(3);

type LossCurveProps = FigureProps & { model: ModelKey };

/** Training loss at every logged step, with each epoch's mean. */
export function LossCurve({ title, model }: LossCurveProps) {
  const run = TRAINING[model];
  const facts = RUNS[model];
  const points = run.points;
  const half = run.steps / 2;
  const yMax = Y_MAX[model];

  const box = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 936;
  const narrow = width < 480;
  // On a phone each epoch label takes two lines, so the plot starts a little lower.
  const top = narrow ? 44 : M.top;
  const seen = useSeenOnce(figure, 0.35);
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  // Hide the line for its draw-on only once scripts run, so the server HTML always shows it.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const x = (step: number) => M.left + (step / run.steps) * (width - M.left - M.right);
  const y = (loss: number) => top + (1 - Math.min(loss, yMax) / yMax) * (HEIGHT - top - M.bottom);

  const { path, means, spikes } = useMemo(() => {
    const d = points
      .map(([s, l], i) => `${i ? "L" : "M"}${x(s).toFixed(1)} ${y(l).toFixed(1)}`)
      .join("");
    const mean = (from: number, to: number) => {
      const inside = points.filter(([s]) => s > from && s <= to);
      return inside.reduce((sum, p) => sum + p[1], 0) / inside.length;
    };
    return {
      path: d,
      means: [mean(0, half), mean(half, run.steps)] as const,
      spikes: points.filter(([, l]) => l > yMax),
    };
    // x and y depend only on width and the run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, model]);

  const ticks = Array.from(
    { length: Math.floor(yMax / 0.1 + 1e-9) + 1 },
    (_, i) => +(i * 0.1).toFixed(1),
  ).filter((_, i, all) => all.length <= 5 || i % 2 === 0);
  // Round intervals (100, 200, 250 or 500), none too close to the last step, which ends the axis.
  const every = [100, 200, 250, 500].find((n) => run.steps / n <= 4) ?? 500;
  const stepTicks = Array.from(
    { length: Math.floor(run.steps / every) + 1 },
    (_, i) => i * every,
  ).filter((s) => run.steps - s > run.steps * (narrow ? 0.3 : 0.12));

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const sx = ((event.clientX - rect.left) / rect.width) * width;
    let best = 0;
    points.forEach(([s], i) => {
      if (Math.abs(x(s) - sx) < Math.abs(x(points[best]![0]) - sx)) best = i;
    });
    setHover(best);
  };

  const first = points[0]!;
  const last = points.at(-1)!;
  const hp = hover === null ? null : points[hover]!;

  return (
    <div className="fig" ref={figure}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· training loss, logged every 10 steps</span>
        </div>
      </div>

      <div className="readout">
        <span className="n lc-n">
          {fmtLoss(first[1])}
          <NumArrow length={0.34} />
          {fmtLoss(last[1])}
        </span>
        <span className="of">
          from step {first[0]} to step {formatInt(last[0])} of {formatInt(run.steps)}
        </span>
      </div>

      <div className="lc" ref={box} data-drawn={mounted ? seen || reduce : undefined}>
        <svg
          viewBox={`0 0 ${width} ${HEIGHT}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          aria-hidden="true"
        >
          {ticks.map((t) => (
            <g key={t} className="lc-grid">
              <line x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end">
                {t.toFixed(1)}
              </text>
            </g>
          ))}
          {stepTicks.map((s) => (
            <text
              key={s}
              className="lc-x"
              x={x(s)}
              y={HEIGHT - 8}
              textAnchor={s === 0 ? "start" : "middle"}
            >
              {formatInt(s)}
            </text>
          ))}
          <text className="lc-x" x={x(run.steps)} y={HEIGHT - 8} textAnchor="end">
            {formatInt(run.steps)} steps
          </text>

          <line
            className="lc-epoch"
            x1={x(half)}
            x2={x(half)}
            y1={top - 14}
            y2={HEIGHT - M.bottom}
          />
          {/* Each epoch's mean is named in its label above the plot, so no text sits on the curve. */}
          {([0, 1] as const).map((i) => {
            const at = x(half) + (i ? 6 : -6);
            const anchor = i ? "start" : "end";
            return narrow ? (
              <text key={i} className="lc-epoch-t" x={at} y={top - 30} textAnchor={anchor}>
                <tspan x={at}>epoch {i + 1}</tspan>
                <tspan x={at} dy={13}>
                  mean {fmtLoss(means[i])}
                </tspan>
              </text>
            ) : (
              <text key={i} className="lc-epoch-t" x={at} y={top - 18} textAnchor={anchor}>
                epoch {i + 1} · mean {fmtLoss(means[i])}
              </text>
            );
          })}

          {means.map((v, i) => (
            <g key={i} className="lc-mean">
              <line x1={x(i * half)} x2={x((i + 1) * half)} y1={y(v)} y2={y(v)} />
            </g>
          ))}

          <path className="lc-line" d={path} pathLength={1} />

          {spikes.map(([s]) => (
            <g key={s} className="lc-spike">
              <path d={`M${x(s) - 4} ${top + 6}L${x(s)} ${top}L${x(s) + 4} ${top + 6}`} />
            </g>
          ))}
          {spikes.length > 0 && (
            <text className="lc-spike-t" x={x(spikes.at(-1)![0]) + 10} y={top + 5}>
              {narrow
                ? `${spikes.map(([, l]) => fmtLoss(l)).join(", ")} ↑`
                : `${spikes.map(([, l]) => fmtLoss(l)).join(" and ")} at steps ${spikes.map(([st]) => st).join(" and ")}, above the scale`}
            </text>
          )}

          {hp && (
            <g className="lc-hover">
              <line x1={x(hp[0])} x2={x(hp[0])} y1={top} y2={HEIGHT - M.bottom} />
              <circle cx={x(hp[0])} cy={y(hp[1])} r={3.5} />
            </g>
          )}
        </svg>
      </div>

      <p className="nl-note" aria-live="polite">
        {hp
          ? `Step ${formatInt(hp[0])} · epoch ${hp[0] <= half ? 1 : 2} · loss ${fmtLoss(hp[1])} · gradient norm ${hp[2]}`
          : `${formatInt(facts.rows)} rows, 2 epochs, ${formatInt(run.steps)} steps, ${Math.round(facts.trainSeconds / 60)} minutes of training on one H200. Training loss only: the runs logged no validation loss.`}
      </p>
    </div>
  );
}
