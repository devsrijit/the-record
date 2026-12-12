import { useEffect, useMemo, useRef, useState } from "react";

import { SET_SLUGS, type RowIndex } from "@/data/rows/index-parse";
import { hitTest, markOrigin, type AtlasLayout, type Hit } from "@/data/rows/layout";
import { labelOf, shortOf, type GroupKey, type RowRef } from "@/data/rows/selection";
import type { SetSlug } from "@/data/training-sets";
import { formatInt } from "@/lib/format";

import { BLACK, drawColumn, ease, readPalette, type Palette } from "./atlas-draw";

const MOVE = 520;
const STAGGER = 120;
const LEAVE = 200;
const ENTER = 240;
const ENTER_DELAY = 160;

type AtlasProps = {
  layout: AtlasLayout;
  indexes: Map<SetSlug, RowIndex>;
  groupKey: GroupKey;
  open: RowRef | undefined;
  onOpen: (ref: RowRef) => void;
  onGroup: (value: string) => void;
  onSet: (set: SetSlug) => void;
};

/** Marks of one layout: where each row sits, keyed by set and row. */
interface Placed {
  key: Float64Array;
  x: Int32Array;
  y: Int32Array;
  lineH: Int32Array;
  cap: Int32Array;
  set: Uint8Array;
  row: Int32Array;
  n: number;
}

const keyOf = (s: number, i: number) => s * 1_000_000 + i;

function place(layout: AtlasLayout): Placed {
  let n = 0;
  for (const b of layout.bands) for (const g of b.groups) n += g.rows.length;
  const out: Placed = {
    key: new Float64Array(n),
    x: new Int32Array(n),
    y: new Int32Array(n),
    lineH: new Int32Array(n),
    cap: new Int32Array(n),
    set: new Uint8Array(n),
    row: new Int32Array(n),
    n,
  };
  let j = 0;
  for (const band of layout.bands) {
    const s = SET_SLUGS.indexOf(band.set);
    for (const g of band.groups) {
      for (let k = 0; k < g.rows.length; k++) {
        const i = g.rows[k] ?? 0;
        const [x, y] = markOrigin(layout, g, k);
        out.key[j] = keyOf(s, i);
        out.x[j] = x;
        out.y[j] = Math.round(y);
        out.lineH[j] = band.lineH;
        out.cap[j] = band.cap;
        out.set[j] = s;
        out.row[j] = i;
        j++;
      }
    }
  }
  return out;
}

/** The full name when it fits beside its count (12px sans, about 6.6px a letter), else the short one. */
function fitLabel(
  key: GroupKey,
  value: string,
  label: string,
  count: number,
  width: number,
  stacked: boolean,
): string {
  if (stacked) return label;
  const need = label.length * 6.6 + formatInt(count).length * 7 + 6;
  return need <= width ? label : shortOf(key, value);
}

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Every selected row as a column of ticks on one canvas. Labels, counts, the hover frame and the
 * tooltip are DOM on top of it, so they stay crisp and readable by assistive tech elsewhere.
 */
export function Atlas({ layout, indexes, groupKey, open, onOpen, onGroup, onSet }: AtlasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const placedRef = useRef<Placed | undefined>(undefined);
  const paletteRef = useRef<Palette | undefined>(undefined);
  const [hover, setHover] = useState<(Hit & { x: number; y: number }) | undefined>(undefined);
  const placed = useMemo(() => place(layout), [layout]);
  const bySet = useMemo(() => SET_SLUGS.map((s) => indexes.get(s)), [indexes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;
    paletteRef.current ??= readPalette(canvas);
    const palette = paletteRef.current;
    const W = layout.width;
    const H = layout.height;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    if (W === 0 || H === 0) return;
    const image = ctx.createImageData(W, H);
    const buf = new Uint32Array(image.data.buffer);

    const prev = placedRef.current;
    placedRef.current = placed;
    const from = new Map<number, number>();
    if (prev) for (let j = 0; j < prev.n; j++) from.set(prev.key[j] ?? 0, j);
    const nextKeys = new Set<number>(placed.key);
    const leaving: number[] = [];
    if (prev) for (let j = 0; j < prev.n; j++) if (!nextKeys.has(prev.key[j] ?? 0)) leaving.push(j);

    const column = (p: Placed, j: number, x: number, y: number, alpha: number) => {
      const index = bySet[p.set[j] ?? 0];
      if (!index || alpha <= 0) return;
      drawColumn(
        buf,
        W,
        H,
        layout,
        index,
        p.row[j] ?? 0,
        x,
        y,
        p.lineH[j] ?? 0,
        p.cap[j] ?? 1,
        alpha,
        palette,
      );
    };

    const frame = (elapsed: number) => {
      buf.fill(BLACK);
      if (prev) {
        for (const j of leaving) {
          const a = 1 - Math.min(1, elapsed / LEAVE);
          if (a > 0) column(prev, j, prev.x[j] ?? 0, prev.y[j] ?? 0, a);
        }
      }
      for (let j = 0; j < placed.n; j++) {
        const tx = placed.x[j] ?? 0;
        const ty = placed.y[j] ?? 0;
        const was = from.get(placed.key[j] ?? 0);
        if (was === undefined || !prev) {
          const a = prev ? Math.min(1, Math.max(0, (elapsed - ENTER_DELAY) / ENTER)) : 1;
          column(placed, j, tx, ty, a);
          continue;
        }
        const delay = (tx / Math.max(1, W)) * STAGGER;
        const t = ease(Math.min(1, Math.max(0, (elapsed - delay) / MOVE)));
        const fx = prev.x[was] ?? tx;
        const fy = prev.y[was] ?? ty;
        column(placed, j, Math.round(fx + (tx - fx) * t), Math.round(fy + (ty - fy) * t), 1);
      }
      ctx.putImageData(image, 0, 0);
    };

    const total = MOVE + STAGGER;
    if (!prev || reducedMotion()) {
      frame(total);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      frame(elapsed);
      if (elapsed < total) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      frame(total);
    };
  }, [layout, placed, bySet]);

  // Pointer: one lookup per animation frame at most.
  const pending = useRef<{ x: number; y: number } | undefined>(undefined);
  const rafRef = useRef(0);
  const locate = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const rect = canvas.getBoundingClientRect();
    const x = Math.floor((clientX - rect.left) * (layout.width / rect.width));
    const y = Math.floor((clientY - rect.top) * (layout.height / rect.height));
    const hit = hitTest(layout, x, y);
    return hit ? { ...hit, x: clientX - rect.left, y: clientY - rect.top } : undefined;
  };
  const onMove = (e: React.PointerEvent) => {
    pending.current = { x: e.clientX, y: e.clientY };
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const p = pending.current;
      if (!p) return;
      const hit = locate(p.x, p.y);
      setHover((old) => (old && hit && old.group === hit.group && old.k === hit.k ? old : hit));
    });
  };
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const dpr = layout.dpr;
  const frameFor = (set: SetSlug, i: number) => {
    for (const band of layout.bands) {
      if (band.set !== set) continue;
      for (const g of band.groups) {
        const k = g.rows.indexOf(i);
        if (k < 0) continue;
        const [x, y] = markOrigin(layout, g, k);
        return { left: x / dpr, top: y / dpr, width: layout.pitch / dpr, height: band.lineH / dpr };
      }
    }
    return undefined;
  };
  const hoverRow = hover ? (hover.group.rows[hover.k] ?? 0) : 0;
  const hoverIndex = hover ? indexes.get(hover.band.set) : undefined;
  const hoverFrame = hover ? frameFor(hover.band.set, hoverRow) : undefined;
  const openFrame = open ? frameFor(open.set, open.i) : undefined;

  return (
    <div className="atlas" style={{ height: layout.cssHeight }}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ width: layout.cssWidth, height: layout.cssHeight }}
        data-hovering={hover ? "" : undefined}
        onPointerMove={onMove}
        onPointerLeave={() => {
          pending.current = undefined;
          setHover(undefined);
        }}
        onClick={(e) => {
          const hit = locate(e.clientX, e.clientY);
          const i = hit?.group.rows[hit.k];
          if (hit && i !== undefined) onOpen({ set: hit.band.set, i });
        }}
      />
      {layout.bands.map((band) => (
        <div
          key={band.set}
          className="atlas-band-label"
          data-side={layout.labelColumn ? "" : undefined}
          style={{ top: layout.labelColumn ? band.marksTop : band.top }}
        >
          <button type="button" onClick={() => onSet(band.set)}>
            <span className="model">{band.model}</span>
            <span className="slug">{band.set}</span>
          </button>
          <span className="num count">{formatInt(band.total)}</span>
        </div>
      ))}
      {layout.bands.flatMap((band) =>
        band.groups.map((g) => (
          <button
            key={`${groupKey}:${band.set}:${g.value}`}
            type="button"
            className="atlas-group"
            style={{
              left: g.x / dpr,
              top: g.y / dpr - 22,
              maxWidth: layout.stacked ? undefined : g.w / dpr,
            }}
            onClick={() => onGroup(g.value)}
            title={`${labelOf(groupKey, g.value)}: show only these rows`}
          >
            <span className="name">
              {fitLabel(groupKey, g.value, g.label, g.rows.length, g.w / dpr, layout.stacked)}
            </span>
            <span className="num">{formatInt(g.rows.length)}</span>
          </button>
        )),
      )}
      {openFrame && <span className="atlas-frame open" style={openFrame} aria-hidden="true" />}
      {hover && hoverFrame && hoverIndex && (
        <>
          <span className="atlas-frame" style={hoverFrame} aria-hidden="true" />
          <span
            className="atlas-tip"
            aria-hidden="true"
            data-flip={hover.x > layout.cssWidth - 220 ? "" : undefined}
            style={{ left: hoverFrame.left, top: hoverFrame.top }}
          >
            <span className="mono">{hoverIndex.ids[hoverRow]}</span>
            <span>
              {labelOf("kind", hoverIndex.dict.kind[hoverIndex.facet.kind[hoverRow] ?? 0] ?? "")} ·{" "}
              <span className="num">{hoverIndex.turns[hoverRow]}</span> turns
            </span>
          </span>
        </>
      )}
    </div>
  );
}
