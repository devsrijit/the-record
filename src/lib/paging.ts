/**
 * Space, Shift+Space, Page Down and Page Up that never stop halfway through a figure.
 *
 * The browser pages by a fixed distance, so where each press stops depends on the window's
 * height and on everything above: a figure or a table is often cut in half at an edge. Here each
 * press weighs a few stopping places within one page (a plain page, a figure centred, a figure
 * at the top or just out of view, a heading at the top) and takes the one that cuts the fewest
 * blocks. A press never moves further than one page, so no line is skipped.
 *
 * The home page's story cards keep their native scroll snapping: paging is only taken over
 * inside the article, below `#snapzone`'s top edge.
 */
import { pageTo, scrollBase } from "./scroll";

/** Blocks that should not be cut by the window's edges. */
const BLOCKS = "main figure.figure, main .models, main table, main .entries";
const HEADINGS = "main .prose h2, main section > .prose > h2";
/** Graphics without text that a press must not skip either. */
const GRAPHICS = "main svg, main canvas, main img, main video";
/** Where a heading sits under the header after a jump to it (its scroll-margin-top). */
const HEADING_OFFSET = 96;
/** How much of the last view stays on screen after a full page. */
const OVERLAP = 32;

type Span = { top: number; bottom: number };

const INTERACTIVE =
  "input, textarea, select, button, summary, [contenteditable=''], [contenteditable='true'], " +
  "[role='button'], [role='tab'], [role='radio'], [role='slider'], [role='switch'], " +
  "[role='checkbox'], [role='textbox'], [role='listbox'], [role='menu'], [role='spinbutton']";

function direction(event: KeyboardEvent): 1 | -1 | 0 {
  if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return 0;
  if (event.key === "PageDown") return 1;
  if (event.key === "PageUp") return -1;
  if (event.key === " " || event.code === "Space") return event.shiftKey ? -1 : 1;
  return 0;
}

/**
 * Every line of text and every graphic in the main content, as page spans. A press may skip
 * blank space between them, never one of them.
 */
function contentSpans(y: number): Span[] {
  const out: Span[] = [];
  const main = document.querySelector("main");
  if (!main) return out;
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      if (box.height > 0) out.push({ top: box.top + y, bottom: box.bottom + y });
    }
  }
  for (const node of main.querySelectorAll(GRAPHICS)) {
    const box = node.getBoundingClientRect();
    if (box.height > 0) out.push({ top: box.top + y, bottom: box.bottom + y });
  }
  return out;
}

function spans(selector: string, y: number): Span[] {
  const out: Span[] = [];
  for (const node of document.querySelectorAll(selector)) {
    // A table inside a figure or a list block is measured with its parent.
    if (node.matches("table") && node.parentElement?.closest(".figure, .models, .entries")) {
      continue;
    }
    const box = node.getBoundingClientRect();
    if (box.height === 0) continue;
    out.push({ top: box.top + y, bottom: box.bottom + y });
  }
  return out;
}

/** The scroll position for the next key press, or null to leave it to the browser. */
export function nextStop(dir: 1 | -1): number | null {
  const now = window.scrollY;
  const y = scrollBase();
  const vh = window.innerHeight;
  const header = document.querySelector<HTMLElement>(".site-header")?.offsetHeight ?? 64;
  const avail = vh - header;
  const max = document.documentElement.scrollHeight - vh;
  if (avail < 240) return null;

  // On the home page the story above the article belongs to scroll snapping.
  const zone = document.getElementById("snapzone");
  const floor = zone ? zone.getBoundingClientRect().top + now : 0;
  if (zone) {
    if (dir === 1 && y < floor - 2) return null;
    if (dir === -1 && y <= floor + 2) return null;
  }

  // The furthest a press may go without skipping anything unread: up to the next content that
  // was not fully in view, so blank space between blocks can be passed over.
  let reach = dir === 1 ? Infinity : -Infinity;
  for (const c of contentSpans(now)) {
    if (dir === 1 && c.bottom > y + vh + 1) reach = Math.min(reach, Math.min(c.top, y + vh));
    if (dir === -1 && c.top < y + header - 1)
      reach = Math.max(reach, Math.max(c.bottom, y + header));
  }
  const far =
    dir === 1
      ? Math.min(reach - header - 8, y + avail + 240, max)
      : Math.max(reach - vh + 8, y - avail - 240, floor, 0);

  const step = avail - OVERLAP;
  const limit = dir === 1 ? Math.min(y + step, far) : Math.max(y - step, far);
  if (Math.abs(limit - y) < 2) return null;
  const minMove = Math.min(Math.abs(limit - y), 0.2 * avail);

  const blocks = spans(BLOCKS, now);
  const headings = spans(HEADINGS, now);
  const fits = (b: Span) => b.bottom - b.top <= avail - 16;

  // Candidate stops.
  const candidates = new Set<number>([limit]);
  for (const b of blocks) {
    if (fits(b)) {
      const middle = (b.top + b.bottom) / 2;
      candidates.add(Math.round(middle - (vh + header) / 2)); // centred under the header
      candidates.add(Math.round(b.top - header - 24)); // at the top
      candidates.add(Math.round(b.bottom + 24 - vh)); // ending at the bottom
      candidates.add(Math.round(b.top - vh - 8)); // just below the window
      candidates.add(Math.round(b.bottom - header + 8)); // just above the window
    } else {
      candidates.add(Math.round(b.top - header - 24));
    }
  }
  for (const h of headings) {
    candidates.add(Math.round(h.top - HEADING_OFFSET));
    candidates.add(Math.round(h.top - vh - 8));
  }

  const score = (t: number) => {
    const top = t + header;
    const bottom = t + vh;
    let s = 0;
    for (const b of blocks) {
      const visible = b.bottom > top && b.top < bottom;
      if (!visible) continue;
      const cutTop = b.top < top - 1;
      const cutBottom = b.bottom > bottom + 1;
      if (fits(b)) {
        if (cutTop || cutBottom) {
          // A block cut on the side the reader came from repeats half of what they just read:
          // the worst stop. A block cut on the side they are heading to is a preview: the less
          // of it shows, the milder.
          const behind = dir === 1 ? cutTop : cutBottom;
          const shown = (Math.min(b.bottom, bottom) - Math.max(b.top, top)) / (b.bottom - b.top);
          s -= behind ? 100 : 20 + 80 * shown;
        } else {
          // Fully in view: good, and better the closer it sits to the middle of the window.
          const offset = Math.abs((b.top + b.bottom) / 2 - (top + bottom) / 2);
          s += 15 + 15 * (1 - Math.min(1, offset / (avail / 2)));
        }
      } else if (Math.abs(b.top - (top + 24)) < 2) {
        s += 20; // a tall block that starts at the top
      }
    }
    for (const h of headings) {
      // A heading half under the header.
      if (h.top < top && h.bottom > top - 4) s -= 50;
      if (h.top > top && h.top < bottom) {
        // A heading at the very bottom, with its section below the edge, reads as an orphan.
        if (h.top > bottom - 160) s -= 40;
        if (Math.abs(h.top - (t + HEADING_OFFSET)) < 2) s += 20;
      }
    }
    // Keep the pace of a full page when nothing else differs.
    s += 30 * (Math.abs(t - y) / step);
    return s;
  };

  let best = limit;
  let bestScore = -Infinity;
  for (const t of candidates) {
    const move = (t - y) * dir;
    if (move < minMove - 0.5 || move > Math.abs(far - y) + 0.5) continue;
    if (t < floor - 0.5 || t < 0 || t > max + 0.5) continue;
    const s = score(t);
    if (s > bestScore + 0.01) {
      bestScore = s;
      best = t;
    }
  }
  return best;
}

/** Install the key handler. Returns a function that removes it. */
export function installPaging(): () => void {
  const onKey = (event: KeyboardEvent) => {
    const dir = direction(event);
    if (!dir) return;
    const target = event.target as Element | null;
    if (target?.closest?.(INTERACTIVE)) return;
    // Only page the window, not a scrolling box that has focus.
    if (target && target !== document.body && target !== document.documentElement) {
      const scroller = target.closest?.("pre, [data-scroll], .table-scroll");
      if (scroller && scroller.scrollHeight > scroller.clientHeight) return;
    }
    const stop = nextStop(dir);
    if (stop === null) return;
    event.preventDefault();
    pageTo(stop);
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}
