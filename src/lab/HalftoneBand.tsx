import { useEffect, useRef } from "react";

import { useReducedMotion } from "@/lib/hooks";

import "./lab.css";
import type { LabState } from "./store";

const RAMP = " .:-=+*#%@";
const PASS_MS = 1900;
const FRONT = 14; // columns of flickering glyphs at the pass front

// ---------- the source images, as luminance functions over the band ----------

/** Smooth value noise in [0, 1], for craters and corona streamers. */
function noise2(x: number, y: number) {
  const h = (i: number, j: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const fbm = (x: number, y: number) =>
  0.5 * noise2(x, y) + 0.25 * noise2(x * 2.03, y * 2.03) + 0.125 * noise2(x * 4.1, y * 4.1);

type Lum = (x: number, y: number, w: number, h: number) => number;

const IMAGES: Record<LabState["image"], Lum> = {
  // A dark disc with a thin bright rim and a streaked corona: the white circle, eclipsed.
  eclipse: (x, y, w, h) => {
    const cx = w / 2;
    const cy = h * 0.64;
    const r = h * 0.34;
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d < r - h * 0.012) return 0;
    const a = Math.atan2(dy, dx);
    const streak = 0.25 + 0.75 * fbm(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10) ** 1.5;
    const rim = Math.exp(-(((d - r) / (h * 0.02)) ** 2));
    const corona = Math.exp(-(d - r) / (h * 0.15)) * streak * 0.85;
    const halo = Math.exp(-(d - r) / (h * 0.45)) * 0.05;
    return Math.min(1, rim + corona + halo);
  },
  // A planet's lit edge rising from the bottom, with a thin atmosphere above it. The light
  // falls off sideways from the middle, and the rim is wide enough to stay smooth in coarse cells.
  horizon: (x, y, w, h) => {
    const R = w * 1.25;
    const cx = w / 2;
    const cy = h + R - h * 0.46;
    const d = Math.hypot(x - cx, y - cy);
    const side = Math.exp(-(((x - cx) / (w * 0.34)) ** 2));
    if (d < R) {
      const depth = (R - d) / h;
      return (
        side * (0.42 * Math.exp(-depth * 7) + 0.05 * fbm(x / 36, y / 36) * Math.exp(-depth * 3))
      );
    }
    const rim = Math.exp(-(((d - R) / (h * 0.05)) ** 2));
    const air = Math.exp(-(d - R) / (h * 0.14)) * 0.5;
    return Math.min(1, side * (0.9 * rim + air));
  },
  // A cratered moon, lit from the upper left, half below the edge of the page.
  moon: (x, y, w, h) => {
    const r = h * 0.78;
    const cx = w / 2;
    const cy = h * 1.05;
    const nx = (x - cx) / r;
    const ny = (y - cy) / r;
    const q = nx * nx + ny * ny;
    if (q > 1) return Math.max(0, 0.08 * Math.exp(-(Math.sqrt(q) - 1) * 9));
    const nz = Math.sqrt(1 - q);
    const lambert = Math.max(0, -0.55 * nx - 0.62 * ny + 0.56 * nz);
    const craters = 0.72 + 0.28 * fbm(nx * 5 + 3, ny * 5 + 7) - 0.18 * fbm(nx * 13, ny * 13);
    return Math.min(1, lambert * craters * 1.15);
  },
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * A full-bleed band under the footer: one image, redrawn as a halftone of squares (area follows
 * brightness) or of ASCII glyphs. On first view a pass sweeps left to right; its front flickers
 * through glyphs before each column settles.
 */
export default function HalftoneBand({
  footer,
  image,
  cell,
}: Pick<LabState, "footer" | "image" | "cell">) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const wrap = box.current;
    const el = canvas.current;
    if (!wrap || !el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const lum = IMAGES[image];
    const ascii = footer === "ascii";
    let raf = 0;
    let start = 0;
    let grid: { cols: number; rows: number; w: number; h: number; L: Float32Array } | null = null;

    const build = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      el.width = Math.round(w * dpr);
      el.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const L = new Float32Array(cols * rows);
      for (let j = 0; j < rows; j++) {
        const y = (j + 0.5) * cell;
        const fade = Math.min(1, y / (h * 0.3)); // melt into the black above
        for (let i = 0; i < cols; i++)
          L[j * cols + i] = lum((i + 0.5) * cell, y, w, h) * fade * fade;
      }
      grid = { cols, rows, w, h, L };
    };

    // progress 0..1 of the pass; 1 draws the settled image only
    const draw = (progress: number, time: number) => {
      if (!grid) return;
      const { cols, rows, w, h, L } = grid;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `400 ${cell * 1.15}px "Geist Mono", ui-monospace, monospace`;
      const front = progress * (cols + FRONT);
      for (let i = 0; i < cols; i++) {
        const behind = front - i; // > FRONT: settled; 0..FRONT: in the front; < 0: not reached
        if (behind < 0) continue;
        const inFront = behind < FRONT;
        for (let j = 0; j < rows; j++) {
          const v = L[j * cols + i]!;
          if (v < 0.015) continue;
          const x = i * cell;
          const y = j * cell;
          if (inFront || ascii) {
            let k = Math.min(RAMP.length - 1, Math.round(v * (RAMP.length - 1)));
            if (inFront) {
              const jitter = Math.sin(i * 12.9 + j * 78.2 + time * 0.02) * 43758.5;
              k = Math.min(
                RAMP.length - 1,
                Math.max(1, k + Math.round((jitter - Math.floor(jitter) - 0.5) * 4)),
              );
            }
            const ch = RAMP[k]!;
            if (ch === " ") continue;
            ctx.globalAlpha = inFront ? 0.5 + 0.5 * (1 - behind / FRONT) : 0.35 + 0.65 * v;
            ctx.fillText(ch, x + cell / 2, y + cell / 2 + cell * 0.05);
          } else {
            const s = cell * 0.9 * Math.sqrt(v);
            if (s < 0.6) continue;
            ctx.globalAlpha = 1;
            ctx.fillRect(x + (cell - s) / 2, y + (cell - s) / 2, s, s);
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    const run = (now: number) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / PASS_MS);
      draw(ease(t) * 1.0001, now);
      if (t < 1) raf = requestAnimationFrame(run);
      else draw(2, now);
    };

    build();
    let played = reduce;
    if (played) draw(2, 0);

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting || played) return;
        played = true;
        raf = requestAnimationFrame(run);
      },
      { threshold: 0.35 },
    );
    io.observe(wrap);
    const ro = new ResizeObserver(() => {
      build();
      if (played && !raf) draw(2, 0);
      else if (played) {
        cancelAnimationFrame(raf);
        raf = 0;
        draw(2, 0);
      }
    });
    ro.observe(wrap);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [footer, image, cell, reduce]);

  return (
    <div className="lab-halftone" ref={box} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
