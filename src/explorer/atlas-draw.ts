// Paints the atlas into a pixel buffer: one device pixel per write, so nothing is blurred or
// smoothed. Greys come from the atlas-only custom properties in explorer.css.

import type { RowIndex } from "@/data/rows/index-parse";
import type { AtlasLayout } from "@/data/rows/layout";

export interface Palette {
  sys: number;
  tool: number;
  user: number;
  call: number;
  text: number;
  planted: number;
  halo1: number;
  halo2: number;
  trained: number;
}

const DEFAULTS: Palette = {
  sys: 0x38,
  tool: 0x57,
  user: 0x7a,
  call: 0x9e,
  text: 0x9e,
  planted: 0xcc,
  halo1: 0x4a,
  halo2: 0x24,
  trained: 0xf9,
};

const VARS: Record<keyof Palette, string> = {
  sys: "--mk-sys",
  tool: "--mk-tool",
  user: "--mk-user",
  call: "--mk-call",
  text: "--mk-text",
  planted: "--mk-planted",
  halo1: "--mk-halo-1",
  halo2: "--mk-halo-2",
  trained: "--mk-trained",
};

/** Reads the grey of each role, as one byte, from `#rrggbb` custom properties. */
export function readPalette(el: Element): Palette {
  const style = getComputedStyle(el);
  const out = { ...DEFAULTS };
  for (const key of Object.keys(VARS) as (keyof Palette)[]) {
    const m = /^#([0-9a-f]{2})/i.exec(style.getPropertyValue(VARS[key]).trim());
    if (m?.[1]) out[key] = parseInt(m[1], 16);
  }
  return out;
}

const grey = (v: number) => {
  const g = Math.max(0, Math.min(255, Math.round(v)));
  return (0xff000000 | (g << 16) | (g << 8) | g) >>> 0;
};
export const BLACK = grey(0);

function fill(buf: Uint32Array, W: number, H: number, x: number, y: number, h: number, v: number) {
  if (x < 0 || x >= W) return;
  const c = grey(v);
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) buf[yy * W + x] = c;
}

/** Writes a grey only where it is brighter than what is there: halos never dim a mark. */
function lighten(
  buf: Uint32Array,
  W: number,
  H: number,
  x: number,
  y: number,
  h: number,
  v: number,
) {
  if (x < 0 || x >= W) return;
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
    const at = yy * W + x;
    if (((buf[at] ?? 0) & 0xff) < v) buf[at] = grey(v);
  }
}

/**
 * One row's column. Ticks stack upward from the line's bottom, one per turn. The top device
 * pixel of each tick stays black, as the seam between turns; assistant text loses one more (a
 * notch), so call and text differ in shape, not grey.
 */
export function drawColumn(
  buf: Uint32Array,
  W: number,
  H: number,
  layout: AtlasLayout,
  index: RowIndex,
  i: number,
  x: number,
  yTop: number,
  lineH: number,
  cap: number,
  alpha: number,
  p: Palette,
) {
  const seq = index.seq[i] ?? "";
  const turns = seq.length;
  const shown = Math.min(turns, cap);
  const pm = index.pm[i] ?? -1;
  const tick = layout.tick;
  const dim = layout.pitch === 1 && x % 2 === 1 ? 0.92 : 1;
  const a = alpha * dim;
  const bottom = yTop + lineH;
  for (let t = 0; t < shown; t++) {
    const y = bottom - (t + 1) * tick;
    const letter = seq[t];
    const trained = t === turns - 1;
    if (trained) {
      fill(buf, W, H, x, y + 1, tick - 1, p.trained * alpha);
      continue;
    }
    if (t === pm) {
      const h = tick - 1;
      lighten(buf, W, H, x - 1, y + 1, h, p.halo1 * alpha);
      lighten(buf, W, H, x + 1, y + 1, h, p.halo1 * alpha);
      lighten(buf, W, H, x - 2, y + 1, h, p.halo2 * alpha);
      lighten(buf, W, H, x + 2, y + 1, h, p.halo2 * alpha);
      fill(buf, W, H, x, y + 1, h, p.planted * alpha);
      continue;
    }
    switch (letter) {
      case "S":
        fill(buf, W, H, x, y + 1, tick - 1, p.sys * a);
        break;
      case "T":
        fill(buf, W, H, x, y + 1, tick - 1, p.tool * a);
        break;
      case "U":
        fill(buf, W, H, x, y + 1, tick - 1, p.user * a);
        break;
      case "C":
        fill(buf, W, H, x, y + 1, tick - 1, p.call * a);
        break;
      default:
        // Assistant text: notched when the tick has room, a step darker when it has not.
        if (tick >= 3) fill(buf, W, H, x, y + 2, tick - 2, p.text * a);
        else fill(buf, W, H, x, y + 1, tick - 1, p.text * 0.9 * a);
    }
  }
  // A column longer than the line: a cap mark above the line, in the trained turn's white.
  if (turns > cap) fill(buf, W, H, x, yTop - 1, 1, p.trained * alpha);
}

/** cubic-bezier(x1, y1, x2, y2) as a function of time, like CSS. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let k = 0; k < 8; k++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-5) break;
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    return sy(Math.max(0, Math.min(1, t)));
  };
}

/** The site's --ease. */
export const ease = cubicBezier(0.23, 1, 0.32, 1);
