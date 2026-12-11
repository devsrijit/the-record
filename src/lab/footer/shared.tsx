import { useEffect, useRef, useState } from "react";

import { finetunes, optimizations } from "@/content/entries";
import type { EntryMeta } from "@/content/schema";
import { useReducedMotion } from "@/lib/hooks";
import { SITE } from "@/site";

export const GROUPS = [
  { name: "Fine-tuning", unit: "attacks that got through, of 949", entries: finetunes },
  { name: "Optimization", unit: "data prep speedup", entries: optimizations },
] as const;

/** The headline as one string, for screen readers and plain text: "381 to 11" or "9.34×". */
export const said = (entry: EntryMeta) =>
  entry.headline.from !== undefined
    ? `${entry.headline.from} to ${entry.headline.to}`
    : entry.headline.to;

/** The host the site is published on, for addresses shown as text. */
export const HOST = new URL(SITE.url).host;

/**
 * Plays once, the first time the element is well inside the viewport. `undefined` until the
 * client takes over and under reduced motion, so the server HTML shows the finished state.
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

/** The facts every footer carries, in one place. */
export function Credits() {
  return (
    <>
      <span>
        {SITE.author.name} · <a href={SITE.author.url}>srijit.me</a>
      </span>
      <span>
        Built for {SITE.competition.organizer}&apos;s {SITE.competition.name} · December 2026
      </span>
      <span>
        Every page is also plain Markdown: add <code>.md</code> to its address
      </span>
    </>
  );
}
