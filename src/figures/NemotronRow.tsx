import { NEMOTRON } from "@/data/architecture";

import type { FigureProps } from "./registry";

const LAYERS = NEMOTRON.layers;
const WITH = LAYERS.filter((k) => k !== "moe").length;

/** Nemotron's 52 layers in model order, lit where the adapter sits. Static on purpose. */
export function NemotronRow({ title }: FigureProps) {
  return (
    <div className="fig">
      <div className="figtitle">
        {title} <span>· the {LAYERS.length} layers in model order</span>
      </div>

      <div
        className="nr"
        role="img"
        aria-label={`${WITH} of ${LAYERS.length} layers carry the adapter: the Mamba-2 and attention layers. The ${LAYERS.length - WITH} mixture-of-experts layers do not.`}
      >
        {LAYERS.map((kind, i) => (
          <span key={i} className="nr-l" data-on={kind !== "moe"} />
        ))}
      </div>
      <div className="nr-axis" aria-hidden="true">
        <span>layer 1</span>
        <span>{LAYERS.length}</span>
      </div>

      <div className="nr-key" aria-hidden="true">
        <span>
          <i data-on="true" /> {WITH} with the adapter: Mamba-2 & attention
        </span>
        <span>
          <i data-on="false" /> {LAYERS.length - WITH} without: mixture of experts
        </span>
      </div>
    </div>
  );
}
