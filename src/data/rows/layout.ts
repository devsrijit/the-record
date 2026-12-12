// The atlas layout: where every mark sits, in device pixels, so the canvas draws on whole pixels.
// Pure: the same input always gives the same layout, and tests can check it without a canvas.

import type { SetSlug } from "@/data/training-sets";

import type { Band } from "./selection";
import type { RowIndex } from "./index-parse";

export interface GroupBox {
  value: string;
  label: string;
  rows: Int32Array;
  /** Device pixels, top left of the marks. */
  x: number;
  y: number;
  cols: number;
  lines: number;
  /** Width and height of the marks, device pixels. */
  w: number;
  h: number;
}

export interface BandBox {
  set: SetSlug;
  model: string;
  total: number;
  /** CSS pixels: the band's top, and the top of its marks. */
  top: number;
  marksTop: number;
  height: number;
  /** Device pixels: one line of marks, without the gap under it. */
  lineH: number;
  /** Ticks drawn before a column is clipped: the 75th percentile of the set's turn counts. */
  cap: number;
  groups: GroupBox[];
}

export interface AtlasLayout {
  dpr: number;
  /** Device pixels. */
  width: number;
  height: number;
  /** CSS pixels. */
  cssWidth: number;
  cssHeight: number;
  pitch: number;
  tick: number;
  lineGap: number;
  labelColumn: number;
  stacked: boolean;
  bands: BandBox[];
}

export const LABEL_COLUMN = 160;
const BAND_HEADER = 30;
const GROUP_LABEL = 24;
const GROUP_GAP = 6;
const BAND_GAP = 20;
const STACK_GAP = 10;
const BAND_MIN = 92;
/** Narrowest a group's marks get, so a small group keeps its label and count. */
export const GROUP_MIN = 72;
/** Gap between lines of marks, so each line reads as its own strip. */
const LINE_GAP = 5;

/** The 75th percentile of the set's turn counts: the line height of its band, in ticks. */
export function capTurns(index: RowIndex): number {
  if (index.length === 0) return 1;
  const sorted = Array.from(index.turns).sort((a, b) => a - b);
  return Math.max(1, sorted[Math.min(sorted.length - 1, Math.floor(0.75 * sorted.length))] ?? 1);
}

export function layoutAtlas(
  bands: Band[],
  options: { width: number; dpr: number; caps: Map<SetSlug, number> },
): AtlasLayout {
  const dpr = Math.max(1, options.dpr);
  const cssWidth = Math.max(240, Math.floor(options.width));
  const dev = (css: number) => Math.round(css * dpr);
  const stacked = cssWidth < 480;
  const labelColumn = cssWidth >= 900 ? LABEL_COLUMN : 0;
  // Phones with dense screens pack two marks per CSS pixel; elsewhere one mark per CSS pixel.
  const pitch =
    stacked && dpr >= 2 ? Math.max(1, Math.round(0.5 * dpr)) : Math.max(1, Math.round(dpr));
  const tick = Math.max(2, dev(2));
  const lineGap = Math.max(2, dev(LINE_GAP));
  const areaX = dev(labelColumn);
  const areaW = dev(cssWidth) - areaX;
  const perLine = Math.max(1, Math.floor(areaW / pitch));

  let y = 0; // CSS pixels
  const boxes: BandBox[] = bands.map((band) => {
    const cap = options.caps.get(band.index.set) ?? 8;
    const lineH = cap * tick;
    const linePitch = lineH + lineGap;
    const top = y;
    const marksTop = top + (labelColumn ? 0 : BAND_HEADER) + (stacked ? 0 : GROUP_LABEL);
    const groups: GroupBox[] = [];

    if (stacked) {
      let gy = marksTop;
      for (const g of band.groups) {
        gy += GROUP_LABEL;
        const cols = Math.min(perLine, g.rows.length);
        const lines = Math.ceil(g.rows.length / perLine);
        groups.push({
          ...g,
          x: areaX,
          y: dev(gy),
          cols,
          lines,
          w: cols * pitch,
          h: lines * linePitch,
        });
        gy += Math.ceil((lines * linePitch) / dpr) + STACK_GAP;
      }
      y = gy - STACK_GAP;
    } else {
      const n = band.groups.length;
      const gapDev = dev(GROUP_GAP);
      const usable = Math.max(n, Math.floor((areaW - Math.max(0, n - 1) * gapDev) / pitch));
      const minCols = Math.max(
        1,
        Math.min(Math.floor(usable / n), Math.ceil(dev(GROUP_MIN) / pitch)),
      );
      let lines = Math.max(1, Math.ceil(band.total / usable));
      const colsFor = (l: number) =>
        band.groups.map((g) => Math.max(minCols, Math.ceil(g.rows.length / l)));
      let cols = colsFor(lines);
      while (cols.reduce((a, b) => a + b, 0) > usable && lines < band.total) {
        lines++;
        cols = colsFor(lines);
      }
      let gx = areaX;
      band.groups.forEach((g, k) => {
        const c = cols[k] ?? 1;
        const gl = Math.ceil(g.rows.length / c);
        groups.push({
          ...g,
          x: gx,
          y: dev(marksTop),
          cols: c,
          lines: gl,
          w: c * pitch,
          h: gl * linePitch,
        });
        gx += c * pitch + gapDev;
      });
      // The band is as tall as its tallest group; a small group has fewer lines.
      const tallest = Math.max(1, ...groups.map((g) => g.lines));
      y = marksTop + Math.ceil((tallest * linePitch - lineGap) / dpr);
    }
    // A label beside the band needs room for the model name, its slug and its count.
    if (labelColumn) y = Math.max(y, top + BAND_MIN);
    const box = {
      set: band.index.set,
      model: band.index.model,
      total: band.total,
      top,
      marksTop,
      height: y - top,
      lineH,
      cap,
      groups,
    };
    y += BAND_GAP;
    return box;
  });
  const cssHeight = Math.max(0, y - BAND_GAP);
  return {
    dpr,
    width: dev(cssWidth),
    height: dev(cssHeight),
    cssWidth,
    cssHeight,
    pitch,
    tick,
    lineGap,
    labelColumn,
    stacked,
    bands: boxes,
  };
}

/** Top left of mark k of a group, device pixels (the line's top; the column grows up from its bottom). */
export function markOrigin(layout: AtlasLayout, group: GroupBox, k: number): [number, number] {
  const line = Math.floor(k / group.cols);
  const col = k - line * group.cols;
  return [group.x + col * layout.pitch, group.y + line * (group.h / group.lines)];
}

export interface Hit {
  band: BandBox;
  group: GroupBox;
  k: number;
}

/** The mark under a point, in device pixels. Constant time: arithmetic, no search over marks. */
export function hitTest(layout: AtlasLayout, x: number, y: number): Hit | undefined {
  for (const band of layout.bands) {
    for (const group of band.groups) {
      if (x < group.x || x >= group.x + group.w || y < group.y || y >= group.y + group.h) continue;
      const col = Math.floor((x - group.x) / layout.pitch);
      const line = Math.floor((y - group.y) / (group.h / group.lines));
      const k = line * group.cols + col;
      if (k < group.rows.length) return { band, group, k };
      return undefined;
    }
  }
  return undefined;
}
