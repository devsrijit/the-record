import type { CSSProperties, Ref } from "react";

/**
 * The white circle as a light source: the site's ring mark, drawn large between the hands in the
 * footer. Nothing here moves on its own.
 *
 * The light is a CSS radial gradient, not an SVG blur filter: browsers compute large blurs at a
 * reduced resolution and scale them up, which leaves blocky, banded edges on black. A gradient
 * renders at the screen's own resolution. Its stops follow a Gaussian falloff around the ring,
 * sampled densely near the ring and sparsely far from it, and a faint noise layer (in CSS)
 * dithers the 8-bit steps out of the dark tail. The ring line itself is a plain vector stroke.
 */

/** The light box is this many times the halo box, so the glow can reach past the ring. */
const SPREAD = 1.8;
/** The ring's radius, as a fraction of the halo box's half width. */
const RING = 0.84;

const gauss = (d: number, sigma: number) => Math.exp(-(d * d) / (2 * sigma * sigma));

/** Light at distance d from the ring, in halo half widths: a sharp core, a near glow, a soft
    aura. */
const light = (d: number) => 0.5 * gauss(d, 0.006) + 0.2 * gauss(d, 0.022) + 0.075 * gauss(d, 0.07);

const LIGHT = (() => {
  const stops: string[] = [];
  // Radius in halo half widths, from the centre to the edge of the light box.
  for (let r = 0; r <= SPREAD + 1e-9;) {
    const d = Math.abs(r - RING);
    const pct = (r / SPREAD) * 100;
    stops.push(`rgb(255 255 255 / ${Math.min(1, light(d)).toFixed(4)}) ${pct.toFixed(3)}%`);
    // Fine steps where the light changes fast, coarse ones in the tails.
    r += d < 0.03 ? 0.002 : d < 0.2 ? 0.008 : 0.03;
  }
  stops.push("transparent 100%");
  return `radial-gradient(closest-side, ${stops.join(", ")})`;
})();

export function Halo({ ref }: { ref?: Ref<HTMLDivElement> }) {
  return (
    <div className="halo" aria-hidden="true" ref={ref}>
      <div className="halo-light" style={{ "--light": LIGHT } as CSSProperties} />
      <svg viewBox="0 0 400 400">
        <circle
          cx="200"
          cy="200"
          r={200 * RING}
          fill="none"
          stroke="#fff"
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
