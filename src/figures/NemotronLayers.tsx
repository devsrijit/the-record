import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import { Segmented } from "@/components/Segmented";
import { NEMOTRON, loraParams, type NemotronKind } from "@/data/architecture";
import { formatInt } from "@/lib/format";
import { useReducedMotion, useSeenOnce, useWidth } from "@/lib/hooks";

import type { FigureProps } from "./registry";

type Order = "model" | "grouped";

const LANES: readonly { kind: NemotronKind; name: string; detail: string }[] = [
  { kind: "mamba", name: "Mamba-2", detail: "adapter on in_proj, out_proj" },
  { kind: "attention", name: "Attention", detail: "adapter on q, k, v, o_proj" },
  { kind: "moe", name: "Mixture of experts", detail: "no adapter" },
];

const LAYERS = NEMOTRON.layers;
const COUNT = LAYERS.length;
const WITH_ADAPTER = LAYERS.filter((k) => k !== "moe").length;

/** Slot of each layer when grouped: Mamba first, then attention, then MoE, each in model order. */
const GROUPED_SLOT: readonly number[] = (() => {
  const order = LANES.flatMap(({ kind }) => LAYERS.flatMap((k, i) => (k === kind ? [i] : [])));
  const slot = new Array<number>(COUNT);
  order.forEach((layer, s) => (slot[layer] = s));
  return slot;
})();

const LAYER_AT_SLOT: Record<Order, readonly number[]> = {
  model: LAYERS.map((_, i) => i),
  grouped: GROUPED_SLOT.map((_, s) => GROUPED_SLOT.indexOf(s)),
};

const paramsOf = (kind: NemotronKind) =>
  NEMOTRON.modules[kind].reduce((sum, m) => sum + loraParams(m.in, m.out), 0);

function describe(layer: number): string {
  const kind = LAYERS[layer]!;
  if (kind === "moe") {
    const { routed, active, shared } = NEMOTRON.experts;
    return `Layer ${layer} · mixture of experts: ${routed} experts, ${active} used per token, plus ${shared} shared · no adapter`;
  }
  const names = NEMOTRON.modules[kind].map((m) => m.name).join(", ");
  const label = kind === "mamba" ? "Mamba-2" : "attention";
  return `Layer ${layer} · ${label} · adapter on ${names} · ${formatInt(paramsOf(kind))} parameters`;
}

const DEFAULT_NOTE =
  "The Mamba-2 and attention layers carry the adapter. The mixture-of-experts layers do not: Halo's expert LoRA for this model gives no adapter file that vLLM can serve.";

// Geometry, in px.
const LABEL_H = 20;
const CELL_H = 26;
const LANE_GAP = 12;
const LANE_H = LABEL_H + CELL_H;
const AXIS_H = 48;
const HEIGHT = LANES.length * LANE_H + (LANES.length - 1) * LANE_GAP + AXIS_H;

/**
 * Nemotron's 52 decoder layers in three lanes, one per kind. "Grouped" slides every layer to its
 * kind's block, so the 29 layers with the adapter and the 23 without read as two runs.
 */
export function NemotronLayers({ title }: FigureProps) {
  const [order, setOrder] = useState<Order>("model");
  const [touched, setTouched] = useState(false);
  const [note, setNote] = useState(DEFAULT_NOTE);
  const reduce = useReducedMotion();
  const figure = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const hovered = useRef<number | null>(null);
  const measured = useWidth(box);
  const width = measured || 936;
  const seen = useSeenOnce(figure);

  // Show the grouping once, a moment after the figure comes into view, unless the reader acts first.
  useEffect(() => {
    if (!seen || touched || reduce) return;
    const timer = setTimeout(() => setOrder("grouped"), 1600);
    return () => clearTimeout(timer);
  }, [seen, touched, reduce]);

  const col = width / COUNT;
  const gap = Math.max(1, Math.min(4, col * 0.24));
  const cellW = col - gap;
  const narrow = width < 560;

  const slotOf = (layer: number) => (order === "grouped" ? GROUPED_SLOT[layer]! : layer);
  const laneY = (lane: number) => lane * (LANE_H + LANE_GAP) + LABEL_H;
  const axisY = LANES.length * LANE_H + (LANES.length - 1) * LANE_GAP + 14;

  const cells = useMemo(
    () =>
      LAYERS.map((kind, layer) => ({ kind, layer, lane: LANES.findIndex((l) => l.kind === kind) })),
    [],
  );

  const highlight = (layer: number | null) => {
    if (hovered.current === layer) return;
    const root = svg.current;
    if (hovered.current !== null)
      root?.querySelector(`[data-layer="${hovered.current}"]`)?.removeAttribute("data-hl");
    if (layer !== null) root?.querySelector(`[data-layer="${layer}"]`)?.setAttribute("data-hl", "");
    hovered.current = layer;
    setNote(layer === null ? DEFAULT_NOTE : describe(layer));
  };

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const slot = Math.floor(((event.clientX - rect.left) / rect.width) * COUNT);
    highlight(slot >= 0 && slot < COUNT ? LAYER_AT_SLOT[order][slot]! : null);
  };

  const choose = (value: Order) => {
    setTouched(true);
    setOrder(value);
  };

  const bracket = (from: number, to: number, label: string, lit: boolean) => {
    const x0 = from * col;
    const x1 = (to + 1) * col - gap;
    return (
      <g className="nl-bracket" data-lit={lit}>
        <path d={`M${x0} ${axisY}v5H${x1}v-5`} />
        <text x={(x0 + x1) / 2} y={axisY + 21} textAnchor="middle">
          {label}
        </text>
      </g>
    );
  };

  return (
    <div className="fig" ref={figure}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· {COUNT} decoder layers</span>
        </div>
        <div className="controls">
          <Segmented
            label="Layer order"
            value={order}
            onChange={choose}
            options={[
              { value: "model", label: "Model order" },
              { value: "grouped", label: "By kind" },
            ]}
          />
        </div>
      </div>

      <div className="readout">
        <span className="n">{WITH_ADAPTER}</span>
        <span className="of">of {COUNT} layers carry the adapter</span>
        <span className="pc neutral">
          {formatInt(NEMOTRON.adapterParams)} parameters · {NEMOTRON.share}
        </span>
      </div>

      <div className="nl" ref={box} data-order={order} data-motion={!reduce}>
        <svg
          ref={svg}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          onPointerMove={onMove}
          onPointerLeave={() => highlight(null)}
          aria-hidden="true"
        >
          {LANES.map((lane, i) => {
            const count = LAYERS.filter((k) => k === lane.kind).length;
            return (
              <text
                key={lane.kind}
                className="nl-lane"
                x={0}
                y={laneY(i) - 8}
                data-lit={lane.kind !== "moe"}
              >
                <tspan className="nl-name">{lane.name}</tspan>
                <tspan className="nl-meta">
                  {" "}
                  · {count}
                  {narrow ? "" : ` layers · ${lane.detail}`}
                </tspan>
              </text>
            );
          })}

          {cells.map(({ kind, layer, lane }) => (
            <g
              key={layer}
              className="nl-cell"
              style={{
                transform: `translate(${slotOf(layer) * col}px, ${laneY(lane)}px)`,
                transitionDelay: `${(order === "grouped" ? layer : GROUPED_SLOT[layer]!) * 7}ms`,
              }}
            >
              <rect
                data-layer={layer}
                data-kind={kind}
                width={cellW}
                height={CELL_H}
                rx={Math.min(3, cellW / 3)}
              />
            </g>
          ))}

          <g className="nl-axis" data-show={order === "model"}>
            {[0, 10, 20, 30, 40, 51].map((layer) => (
              <text key={layer} x={layer * col + cellW / 2} y={axisY + 12} textAnchor="middle">
                {layer}
              </text>
            ))}
            <text x={width} y={axisY + 30} textAnchor="end" className="nl-axis-label">
              layer, input to output →
            </text>
          </g>
          <g className="nl-axis" data-show={order === "grouped"}>
            {bracket(0, WITH_ADAPTER - 1, `${WITH_ADAPTER} with the adapter`, true)}
            {bracket(WITH_ADAPTER, COUNT - 1, `${COUNT - WITH_ADAPTER} without`, false)}
          </g>
        </svg>
      </div>

      <p className="figfoot nl-note" aria-live="polite">
        {note}
      </p>
    </div>
  );
}
