export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Hermite smoothstep of x between a and b. */
export function smoothstep(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
