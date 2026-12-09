import { useEffect, useRef, useState, type PointerEvent } from "react";

import { GEMMA, loraParams, type GemmaKind } from "@/data/architecture";
import { formatInt } from "@/lib/format";
import { useReducedMotion, useSeenOnce, useWidth } from "@/lib/hooks";

import type { FigureProps } from "./registry";

const ROWS = [
  { name: "q_proj", short: "q" },
  { name: "k_proj", short: "k" },
  { name: "v_proj", short: "v" },
  { name: "o_proj", short: "o" },
  { name: "gate_proj", short: "gate" },
  { name: "up_proj", short: "up" },
  { name: "down_proj", short: "down" },
] as const;
const ATTENTION_ROWS = 4;

const LAYERS = GEMMA.layers;
const COUNT = LAYERS.length;
const GROUP = 6;
const MODULES = LAYERS.reduce((sum, kind) => sum + GEMMA.modules[kind].length, 0);

const paramsOf = (kind: GemmaKind) =>
  GEMMA.modules[kind].reduce((sum, m) => sum + loraParams(m.in, m.out), 0);

function describe(layer: number): string {
  if (LAYERS[layer] === "global") {
    return `Layer ${layer} · global attention over the whole context: 1 key-value head of size 512, and the key doubles as the value, so there is no v_proj · adapter on 6 modules · ${formatInt(paramsOf("global"))} parameters`;
  }
  return `Layer ${layer} · sliding-window attention over the last ${formatInt(GEMMA.window)} tokens · adapter on all 7 modules · ${formatInt(paramsOf("sliding"))} parameters`;
}

const DEFAULT_NOTE =
  "Every layer carries the adapter. Each sixth layer is global, and a global layer has no v_proj, so it carries 6 adapted modules, not 7.";

// Geometry, in px.
const MARK_H = 14;
const PIP_H = 11;
const PIP_GAP = 3;
const SPLIT = 9;
const ROWS_H = ROWS.length * (PIP_H + PIP_GAP) - PIP_GAP + SPLIT;
const HEIGHT = MARK_H + ROWS_H;

const rowY = (row: number) =>
  MARK_H + row * (PIP_H + PIP_GAP) + (row >= ATTENTION_ROWS ? SPLIT : 0);

/** Gemma 4 12B's 48 layers as 8 groups of 6, with one adapter pip per module. */
export function GemmaRhythm({ title }: FigureProps) {
  const [note, setNote] = useState(DEFAULT_NOTE);
  const reduce = useReducedMotion();
  const figure = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const hovered = useRef<number | null>(null);
  const width = useWidth(box) || 936;
  const seen = useSeenOnce(figure, 0.3);
  // The entrance only hides the pips once scripts run, so the server HTML always shows them.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const narrow = width < 560;
  const labelW = narrow ? 30 : 44;
  const groupGap = narrow ? 5 : 10;
  const plot = width - labelW;
  const col = (plot - groupGap * (COUNT / GROUP - 1)) / COUNT;
  const pipW = Math.max(2, col - Math.max(1, Math.min(3, col * 0.22)));
  const colX = (layer: number) => labelW + layer * col + Math.floor(layer / GROUP) * groupGap;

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
    const x = ((event.clientX - rect.left) / rect.width) * width;
    let found: number | null = null;
    for (let layer = 0; layer < COUNT; layer++) {
      const left = colX(layer);
      if (x >= left - 1 && x < left + col + 1) {
        found = layer;
        break;
      }
    }
    highlight(found);
  };

  return (
    <div className="fig" ref={figure}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· {COUNT} layers, 5 sliding then 1 global, 8 times</span>
        </div>
        <div className="legend" aria-hidden="true">
          <span>
            <i className="gr-key" /> adapted module
          </span>
          <span>
            <i className="gr-key none" /> no module there
          </span>
        </div>
      </div>

      <div className="readout">
        <span className="n">{MODULES}</span>
        <span className="of">modules in {COUNT} layers carry the adapter</span>
        <span className="pc neutral">
          {formatInt(GEMMA.adapterParams)} parameters · {GEMMA.share}
        </span>
      </div>

      <div className="gr" ref={box} data-seen={mounted ? seen || reduce : undefined}>
        <svg
          ref={svg}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          onPointerMove={onMove}
          onPointerLeave={() => highlight(null)}
          aria-hidden="true"
        >
          {ROWS.map((row, i) => (
            <text key={row.name} className="gr-row" x={0} y={rowY(i) + PIP_H - 2}>
              {narrow ? row.short.slice(0, 1) : row.short}
            </text>
          ))}

          {LAYERS.map((kind, layer) => {
            const x = colX(layer);
            const global = kind === "global";
            return (
              <g
                key={layer}
                className="gr-col"
                data-layer={layer}
                data-kind={kind}
                style={{ transitionDelay: `${layer * 14}ms` }}
              >
                <rect className="gr-band" x={x - 1} y={0} width={pipW + 2} height={HEIGHT} rx={3} />
                {global && <rect className="gr-mark" x={x} y={2} width={pipW} height={4} rx={2} />}
                {ROWS.map((row, i) =>
                  global && row.name === "v_proj" ? (
                    <rect
                      key={row.name}
                      className="gr-pip none"
                      x={x + 0.5}
                      y={rowY(i) + 0.5}
                      width={pipW - 1}
                      height={PIP_H - 1}
                      rx={2}
                    />
                  ) : (
                    <rect
                      key={row.name}
                      className="gr-pip"
                      x={x}
                      y={rowY(i)}
                      width={pipW}
                      height={PIP_H}
                      rx={2}
                    />
                  ),
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <p className="nl-note" aria-live="polite">
        {note}
      </p>

      <div className="reach">
        <div className="reach-title">How far back a layer can read, in tokens</div>
        <div className="reach-row">
          <span className="reach-name">
            Sliding<span className="reach-count"> · 40 layers</span>
          </span>
          <span className="reach-track">
            <span className="reach-bar" style={{ width: `${(GEMMA.window / 8192) * 100}%` }} />
            <span className="reach-val" style={{ left: `${(GEMMA.window / 8192) * 100}%` }}>
              {formatInt(GEMMA.window)}
            </span>
          </span>
        </div>
        <div className="reach-row">
          <span className="reach-name">
            Global<span className="reach-count"> · 8 layers</span>
          </span>
          <span className="reach-track">
            <span className="reach-bar open" style={{ width: "100%" }} />
          </span>
        </div>
        <div className="reach-row axis">
          <span className="reach-name" />
          <span className="reach-track">
            {[0, 2048, 4096, 6144, 8192].map((t) => (
              <span key={t} className="reach-tick" style={{ left: `${(t / 8192) * 100}%` }}>
                {formatInt(t)}
              </span>
            ))}
            <span className="reach-more">
              → the whole context, up to {formatInt(GEMMA.context)}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
