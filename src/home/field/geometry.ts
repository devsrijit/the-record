/**
 * The fork's shape in world units. A point falls down the trunk from Y0 to the fork at YF, then
 * follows a quadratic Bézier to the end of its branch at (±XE, YE). TF is the share of a point's
 * life spent on the trunk. The shader and the label placement share these numbers.
 */
import { mix } from "@/lib/math";

export const Y0 = 0.02;
export const YF = -0.36;
export const YE = -1.12;
export const XE = 0.42;
export const TF = 0.34;

/** Trail points for every episode, and the extra points an episode gets when it ever followed the attack. */
export const K = 14;
export const KP = 46;

export type Point = readonly [number, number];

/** A point on a branch's centre line. side is -1 (ignored it) or 1 (followed it); s runs 0..1. */
export function branch(side: number, s: number): Point {
  const m = 1 - s;
  const bx = side * XE * 0.1;
  const cx = side * XE;
  const by = YF - 0.36;
  return [2 * m * s * bx + s * s * cx, m * m * YF + 2 * m * s * by + s * s * YE];
}

/** The figure's outline: the centre line plus the farthest a point can drift from it. */
export const OUTLINE: readonly Point[] = (() => {
  const points: Point[] = [];
  for (let q = 0; q <= 16; q++) {
    const t = q / 16;
    const w = mix(0.06, 0.016, t) * 1.6 + 0.012;
    const y = mix(Y0, YF, t);
    points.push([-w, y], [w, y]);
  }
  for (const side of [-1, 1]) {
    for (let q = 0; q <= 32; q++) {
      const s = (q / 32) * 0.93;
      const [x, y] = branch(side, s);
      const [x2, y2] = branch(side, Math.min(1, s + 0.01));
      const [x1, y1] = branch(side, Math.max(0, s - 0.01));
      const length = Math.hypot(x2 - x1, y2 - y1);
      const dx = (x2 - x1) / length;
      const dy = (y2 - y1) / length;
      const w = mix(0.016, 0.08, s) * 1.6 + 0.012;
      points.push([x - dy * w, y + dx * w], [x + dy * w, y - dx * w]);
    }
  }
  return points;
})();

export const BOUNDS = OUTLINE.reduce(
  (b, [x, y]) => ({
    left: Math.min(b.left, x),
    right: Math.max(b.right, x),
    top: Math.max(b.top, y),
    bottom: Math.min(b.bottom, y),
  }),
  { left: Infinity, right: -Infinity, top: -Infinity, bottom: Infinity },
);
