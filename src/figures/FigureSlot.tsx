import type { ReactNode } from "react";

import { FIGURES } from "./registry";

type FigureSlotProps = { name?: string; title?: string; children?: ReactNode };

/**
 * A `:::figure` block from a writeup. The registry draws the visual; the block's own text is the
 * caption, and it is the same text that agents read in place of the visual.
 */
export function FigureSlot({ name = "", title = "", children }: FigureSlotProps) {
  const Visual = FIGURES[name];
  if (!Visual) throw new Error(`Unknown figure "${name}".`);
  return (
    <figure className="figure" id={`figure-${name}`}>
      <Visual title={title} />
      <figcaption>{children}</figcaption>
    </figure>
  );
}
