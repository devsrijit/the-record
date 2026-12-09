/**
 * The design lab: live toggles for experiments, on localhost only. Production builds replace
 * `import.meta.env.DEV` with false, so every lab branch and import drops out of the shipped bundle.
 * The panel shows after one visit with `?lab` (and hides again with `?lab=0`).
 */
import { useEffect, useState, useSyncExternalStore } from "react";

export type LabState = {
  footer: "current" | "squares" | "ascii";
  image: "eclipse" | "horizon" | "moon";
  cell: 6 | 8 | 10 | 12;
  ring: "current" | "particles";
  trails: 1 | 2 | 3;
  speed: "slow" | "medium" | "fast";
};

export const LAB_DEFAULTS: LabState = {
  footer: "current",
  image: "eclipse",
  cell: 8,
  ring: "current",
  trails: 2,
  speed: "medium",
};

const STATE_KEY = "record-lab-state";
const FLAG_KEY = "record-lab";

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: LabState = LAB_DEFAULTS;

function read(): LabState {
  const raw = localStorage.getItem(STATE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = { ...LAB_DEFAULTS, ...(raw ? (JSON.parse(raw) as Partial<LabState>) : {}) };
    } catch {
      cached = LAB_DEFAULTS;
    }
  }
  return cached;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  const onStorage = (e: StorageEvent) => e.key === STATE_KEY && fn();
  addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    removeEventListener("storage", onStorage);
  };
}

export function setLab(patch: Partial<LabState>) {
  localStorage.setItem(STATE_KEY, JSON.stringify({ ...read(), ...patch }));
  listeners.forEach((fn) => fn());
}

export function resetLab() {
  localStorage.removeItem(STATE_KEY);
  listeners.forEach((fn) => fn());
}

const serverSnapshot = () => LAB_DEFAULTS;

/** The current lab choices. Always the defaults on the server, in production and during hydration. */
export function useLab(): LabState {
  // `import.meta.env.DEV` is a build constant, so the hook order never changes within one build.
  if (!import.meta.env.DEV) return LAB_DEFAULTS;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useSyncExternalStore(subscribe, read, serverSnapshot);
}

/** Whether to show the panel: set by `?lab`, cleared by `?lab=0`, remembered in localStorage. */
export function useLabEnabled(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const q = new URLSearchParams(location.search);
    if (q.has("lab")) localStorage.setItem(FLAG_KEY, q.get("lab") === "0" ? "0" : "1");
    setOn(localStorage.getItem(FLAG_KEY) === "1");
  }, []);
  return on;
}
