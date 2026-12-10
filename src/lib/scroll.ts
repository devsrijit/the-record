/**
 * Eased scrolling to a section, for in-page links.
 *
 * The curve is an ease-in-out cubic-bezier(0.65, 0, 0.25, 1): slow to start, slow to settle,
 * with the travel in the middle. Duration grows with the log of the distance, so a jump across
 * the whole page is not much slower than a jump to the next section.
 */
import type { MouseEvent } from "react";

import { clamp } from "./math";

/** A CSS-style cubic-bezier easing: x is time, y is progress. */
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const a = (p1: number, p2: number) => 1 - 3 * p2 + 3 * p1;
  const b = (p1: number, p2: number) => 3 * p2 - 6 * p1;
  const c = (p1: number) => 3 * p1;
  const at = (t: number, p1: number, p2: number) => ((a(p1, p2) * t + b(p1, p2)) * t + c(p1)) * t;
  const slope = (t: number, p1: number, p2: number) =>
    3 * a(p1, p2) * t * t + 2 * b(p1, p2) * t + c(p1);
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Newton's method for the t that gives this x, with bisection if the slope is flat.
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = at(t, x1, x2) - x;
      if (Math.abs(err) < 1e-6) return at(t, y1, y2);
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    while (hi - lo > 1e-6) {
      if (at(t, x1, x2) < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(t, y1, y2);
  };
}

const ease = cubicBezier(0.65, 0, 0.25, 1);

const durationFor = (distance: number) =>
  clamp(420 + 150 * Math.log2(1 + distance / 300), 420, 1300);

let cancelCurrent: (() => void) | null = null;
/** Where the running animation ends, or null when none runs. */
let currentTarget: number | null = null;

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

/** The scroll position that puts `node` at the top, minus its `scroll-margin-top`. */
function targetOf(node: Element): number {
  const margin = parseFloat(getComputedStyle(node).scrollMarginTop) || 0;
  return clamp(node.getBoundingClientRect().top + window.scrollY - margin, 0, maxScroll());
}

/**
 * Animate the window's scroll position to `target()` (read every frame, so layout changes
 * above it are followed). A wheel, touch or key press stops it; `done` runs only if it ends.
 */
function animateScroll(
  target: () => number,
  duration: number,
  curve: (p: number) => number,
  done?: () => void,
) {
  cancelCurrent?.();
  const root = document.documentElement;
  const start = window.scrollY;
  // Scroll snapping would pull every frame towards a snap point; pause it while the scroll runs.
  root.style.scrollSnapType = "none";
  const t0 = performance.now();
  let frame = 0;

  const stop = () => {
    cancelAnimationFrame(frame);
    root.style.scrollSnapType = "";
    for (const type of ["wheel", "touchstart", "keydown"] as const) {
      window.removeEventListener(type, stop);
    }
    cancelCurrent = null;
    currentTarget = null;
  };

  const tick = (now: number) => {
    const p = Math.min(1, (now - t0) / duration);
    const end = target();
    currentTarget = end;
    window.scrollTo(0, start + (end - start) * curve(p));
    if (p < 1) {
      frame = requestAnimationFrame(tick);
    } else {
      stop();
      done?.();
    }
  };

  for (const type of ["wheel", "touchstart", "keydown"] as const) {
    window.addEventListener(type, stop, { passive: true });
  }
  cancelCurrent = stop;
  currentTarget = target();
  frame = requestAnimationFrame(tick);
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll to the element with this id. Returns false when there is no such element, so the
 * caller can let the browser handle the link. A wheel, touch or key press stops the animation.
 */
export function scrollToId(id: string): boolean {
  const node = document.getElementById(id);
  if (!node) return false;

  const finish = () => {
    // Move focus for keyboard and screen reader users, without a second jump.
    if (!node.hasAttribute("tabindex")) node.setAttribute("tabindex", "-1");
    node.focus({ preventScroll: true });
    history.replaceState(history.state, "", `#${id}`);
  };

  const distance = Math.abs(targetOf(node) - window.scrollY);
  if (reducedMotion() || distance < 2) {
    cancelCurrent?.();
    window.scrollTo(0, targetOf(node));
    finish();
    return true;
  }
  animateScroll(() => targetOf(node), durationFor(distance), ease, finish);
  return true;
}

// Keyboard paging is quick and decelerates, like the browser's own smooth paging.
const pageCurve = cubicBezier(0.25, 0.8, 0.3, 1);

/**
 * Where the page is heading: the end of a running animation, or the current position. A second
 * key press during a paging animation pages on from where the first one ends.
 */
export const scrollBase = () => currentTarget ?? window.scrollY;

/** Scroll the window to `y` for a key press: a short eased move, instant with reduced motion. */
export function pageTo(y: number) {
  const end = clamp(y, 0, maxScroll());
  if (reducedMotion()) {
    cancelCurrent?.();
    window.scrollTo(0, end);
    return;
  }
  const distance = Math.abs(end - window.scrollY);
  animateScroll(() => end, clamp(260 + distance * 0.18, 300, 480), pageCurve);
}

/** Click handler for `<a href="#id">`: eased scroll, unless a modifier key asks for a new tab. */
export function onHashLinkClick(event: MouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const hash = event.currentTarget.hash;
  if (!hash || event.currentTarget.pathname !== window.location.pathname) return;
  if (scrollToId(decodeURIComponent(hash.slice(1)))) event.preventDefault();
}

/**
 * Click handler for a router link to a section of the home page: on the home page itself it
 * scrolls there with the same easing; from any other page the router navigates as usual.
 */
export function onHomeSectionClick(id: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    if (window.location.pathname === "/" && scrollToId(id)) event.preventDefault();
  };
}
