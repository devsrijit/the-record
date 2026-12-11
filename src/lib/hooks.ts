import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

const REDUCE = "(prefers-reduced-motion: reduce)";

function subscribeReduce(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True when the visitor asked for less motion. False during server rendering. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduce,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

/** True while the element is at least `threshold` visible. */
export function useInView(ref: RefObject<Element | null>, threshold = 0.15): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry?.isIntersecting ?? false),
      { threshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold]);
  return inView;
}

/** Becomes true the first time the element is `threshold` visible, and stays true. */
export function useSeenOnce(ref: RefObject<Element | null>, threshold = 0.45): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || seen) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, threshold, seen]);
  return seen;
}

/** Width of the element in CSS pixels, updated on resize. 0 until mounted. */
export function useWidth(ref: RefObject<Element | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry?.contentRect.width ?? 0));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

/**
 * Plays once, the first time the element is well inside the viewport. "done" during server
 * rendering and under reduced motion, so the HTML always shows the finished state.
 */
export function usePlayOnce<T extends Element>(threshold = 0.35) {
  const ref = useRef<T>(null);
  const reduce = useReducedMotion();
  const [state, setState] = useState<"done" | "start" | "play">("done");

  useEffect(() => {
    const node = ref.current;
    // The motion setting can arrive one render late: always fall back to the finished state.
    if (!node || reduce) {
      setState("done");
      return;
    }
    setState("start");
    const observer = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setState("play");
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduce, threshold]);

  return { ref, state } as const;
}
