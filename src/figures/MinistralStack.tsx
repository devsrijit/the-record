import { useRef, useState, type CSSProperties, type PointerEvent } from "react";

import { MINISTRAL, loraParams } from "@/data/architecture";
import { formatInt, formatPercent } from "@/lib/format";
import { useWidth } from "@/lib/hooks";

import type { FigureProps } from "./registry";

const RANK = 64;
const MODULES = MINISTRAL.modules;
const LAYERS = MINISTRAL.layers;
const PER_LAYER = MODULES.reduce((sum, m) => sum + loraParams(m.in, m.out), 0);
const ATTENTION_ROWS = 4;
const MLP_SHARE =
  MODULES.slice(ATTENTION_ROWS).reduce((s, m) => s + loraParams(m.in, m.out), 0) / PER_LAYER;

// Grid geometry, in px.
const GRID_H = 214;
const SPLIT = 8;
const ROW_GAP = 2;
const ROW_H = MODULES.map(
  (m) => ((GRID_H - SPLIT - ROW_GAP * (MODULES.length - 1)) * loraParams(m.in, m.out)) / PER_LAYER,
);
const ROW_Y = ROW_H.map(
  (_, i) =>
    ROW_H.slice(0, i).reduce((a, b) => a + b, 0) + i * ROW_GAP + (i >= ATTENTION_ROWS ? SPLIT : 0),
);

// Close-up geometry: one module at true scale, the largest dimension (14,336) fits CLOSE px.
const CLOSE = 196;
const PAD = 26;
const SCALE = CLOSE / 14336;

/** A unit square placed with a transform, so size changes run as transitions in every browser. */
function Box({
  x,
  y,
  w,
  h,
  className,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  className: string;
}) {
  const style: CSSProperties = {
    transform: `translate(${x}px, ${y}px) scale(${Math.max(w, 0.01)}, ${Math.max(h, 0.01)})`,
  };
  return <rect className={className} width={1} height={1} style={style} />;
}

/** Ministral 3 8B: the adapter on every module of every layer, and one module up close. */
export function MinistralStack({ title }: FigureProps) {
  const [active, setActive] = useState(4); // gate_proj, the largest
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 640;
  const labelW = width < 420 ? 38 : 70;
  const col = (width - labelW) / LAYERS;
  const cellW = Math.max(2, col - Math.max(1, Math.min(3, col * 0.2)));

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const y = ((event.clientY - rect.top) / rect.height) * GRID_H;
    const row = ROW_Y.findIndex((top, i) => y >= top - ROW_GAP && y < top + ROW_H[i]! + ROW_GAP);
    if (row >= 0 && row !== active) setActive(row);
  };

  const m = MODULES[active]!;
  const frozen = m.in * m.out;
  const adapter = loraParams(m.in, m.out);
  // A is in × r, drawn as a tall thin strip left of W; B is r × out, a wide thin strip above it.
  const wW = m.out * SCALE;
  const wH = m.in * SCALE;
  const r = Math.max(1.5, RANK * SCALE);
  const ox = PAD + r + 6;
  const oy = PAD + r + 6;

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title}{" "}
          <span>
            · rank {RANK}, {LAYERS} layers × {MODULES.length} modules
          </span>
        </div>
      </div>

      <div className="readout">
        <span className="n">{LAYERS * MODULES.length}</span>
        <span className="of">modules carry the adapter: all of them</span>
        <span className="pc neutral">
          {formatInt(MINISTRAL.adapterParams)} parameters · {MINISTRAL.share}
        </span>
      </div>

      <div className="ms">
        <div className="ms-grid" ref={box}>
          <svg
            viewBox={`0 0 ${width} ${GRID_H}`}
            onPointerMove={pick}
            onPointerDown={pick}
            aria-hidden="true"
          >
            {MODULES.map((mod, i) => (
              <g key={mod.name} className="ms-row" data-active={i === active}>
                <rect
                  className="ms-band"
                  x={0}
                  y={ROW_Y[i]! - 1}
                  width={width}
                  height={ROW_H[i]! + 2}
                  rx={3}
                />
                <text x={0} y={ROW_Y[i]! + ROW_H[i]! / 2 + 4}>
                  {labelW < 60 ? mod.name.replace("_proj", "") : mod.name}
                </text>
                {Array.from({ length: LAYERS }, (_, layer) => (
                  <rect
                    key={layer}
                    className="ms-cell"
                    x={labelW + layer * col}
                    y={ROW_Y[i]}
                    width={cellW}
                    height={ROW_H[i]}
                    rx={Math.min(2, ROW_H[i]! / 4)}
                  />
                ))}
              </g>
            ))}
          </svg>
          <div className="ms-axis" style={{ paddingLeft: labelW }}>
            <span>layer 0</span>
            <span>
              attention {formatPercent(1 - MLP_SHARE, 1, 1)} · MLP {formatPercent(MLP_SHARE, 1, 1)}{" "}
              of each layer&apos;s adapter
            </span>
            <span>33</span>
          </div>
        </div>

        <div className="ms-close">
          <div className="ms-close-title">
            One module up close: <b>{m.name}</b>
          </div>
          <svg viewBox={`0 0 ${CLOSE + PAD * 2 + 12} ${CLOSE + PAD * 2 + 12}`} aria-hidden="true">
            <Box className="ms-w" x={ox} y={oy} w={wW} h={wH} />
            <Box className="ms-lora" x={ox - r - 6} y={oy} w={r} h={wH} />
            <Box className="ms-lora" x={ox} y={oy - r - 6} w={wW} h={r} />
            <text
              className="ms-t"
              textAnchor="end"
              dominantBaseline="middle"
              style={{ transform: `translate(${ox - r - 10}px, ${oy + wH / 2}px)` }}
            >
              A
            </text>
            <text
              className="ms-t"
              textAnchor="middle"
              style={{ transform: `translate(${ox + wW / 2}px, ${oy - r - 12}px)` }}
            >
              B
            </text>
          </svg>
          <dl className="ms-facts">
            <div>
              <dt>Frozen weight</dt>
              <dd>
                {formatInt(m.in)} × {formatInt(m.out)} = {formatInt(frozen)}
              </dd>
            </div>
            <div>
              <dt>Adapter, A + B</dt>
              <dd>
                {formatInt(m.in)} × {RANK} + {RANK} × {formatInt(m.out)} = {formatInt(adapter)}
              </dd>
            </div>
            <div>
              <dt>Adapter size</dt>
              <dd>{formatPercent(adapter, frozen, 1)} of the weight it changes</dd>
            </div>
          </dl>
        </div>
      </div>

      <p className="nl-note" aria-live="polite">
        {`${m.name}: ${formatInt(adapter)} parameters per layer, ${formatInt(adapter * LAYERS)} across ${LAYERS} layers. The frozen weight stays as it is; training only changes A and B, and their product is added to it.`}
      </p>
    </div>
  );
}
