import { useState } from "react";

import "./lab.css";
import { resetLab, setLab, useLab, type LabState } from "./store";

type Row<K extends keyof LabState> = {
  key: K;
  label: string;
  options: readonly { value: LabState[K]; label: string }[];
  when?: (s: LabState) => boolean;
};

const ROWS = [
  {
    key: "footer",
    label: "Footer",
    options: [
      { value: "current", label: "Current" },
      { value: "squares", label: "Halftone" },
      { value: "ascii", label: "ASCII" },
    ],
  },
  {
    key: "image",
    label: "Image",
    options: [
      { value: "eclipse", label: "Eclipse" },
      { value: "horizon", label: "Horizon" },
      { value: "moon", label: "Moon" },
    ],
    when: (s: LabState) => s.footer !== "current",
  },
  {
    key: "cell",
    label: "Cell",
    options: [
      { value: 6, label: "6" },
      { value: 8, label: "8" },
      { value: 10, label: "10" },
      { value: 12, label: "12" },
    ],
    when: (s: LabState) => s.footer !== "current",
  },
  {
    key: "ring",
    label: "Ring",
    options: [
      { value: "current", label: "Current" },
      { value: "particles", label: "Particles" },
    ],
  },
  {
    key: "trails",
    label: "Trails",
    options: [
      { value: 1, label: "1" },
      { value: 2, label: "2" },
      { value: 3, label: "3" },
    ],
    when: (s: LabState) => s.ring === "particles",
  },
  {
    key: "speed",
    label: "Speed",
    options: [
      { value: "slow", label: "Slow" },
      { value: "medium", label: "Medium" },
      { value: "fast", label: "Fast" },
    ],
    when: (s: LabState) => s.ring === "particles",
  },
] as const satisfies readonly Row<keyof LabState>[];

/** The lab panel: localhost only, after `?lab`. Choices persist in localStorage. */
export default function LabPanel() {
  const state = useLab();
  const [open, setOpen] = useState(true);

  return (
    <aside className="lab" data-open={open} aria-label="Design lab">
      <div className="lab-head">
        <button
          type="button"
          className="lab-title"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          Lab
        </button>
        {open && (
          <button type="button" className="lab-reset" onClick={resetLab}>
            Reset
          </button>
        )}
      </div>
      {open && (
        <div className="lab-rows">
          {ROWS.filter((r) => !("when" in r) || r.when(state)).map((r) => (
            <div key={r.key} className="lab-row">
              <span>{r.label}</span>
              <div className="lab-seg" role="group" aria-label={r.label}>
                {r.options.map((o) => (
                  <button
                    key={String(o.value)}
                    type="button"
                    aria-pressed={state[r.key] === o.value}
                    onClick={() => setLab({ [r.key]: o.value } as Partial<LabState>)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="lab-hint">Scroll to the footer to see it. ?lab=0 hides this panel.</p>
        </div>
      )}
    </aside>
  );
}
