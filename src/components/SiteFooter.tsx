import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FocusEvent } from "react";

import { Ring } from "@/components/Ring";
import { finetunes, optimizations } from "@/content/entries";
import type { EntryMeta } from "@/content/schema";
import { usePlayOnce, useReducedMotion } from "@/lib/hooks";
import { onHomeSectionClick } from "@/lib/scroll";
import { SITE } from "@/site";

import { startReceiptGL, type ReceiptGL } from "./receipt-gl";

const GROUPS = [
  { name: "Fine-tuning", unit: "attacks that got through, of 949", entries: finetunes },
  { name: "Optimization", unit: "data prep speedup", entries: optimizations },
] as const;

/** The headline as one string for screen readers: "381 to 11" or "9.34×". */
const said = (entry: EntryMeta) =>
  entry.headline.from !== undefined
    ? `${entry.headline.from} to ${entry.headline.to}`
    : entry.headline.to;

/**
 * Bars drawn from the page's own address: each character gives two bars and two gaps, 1 to 3
 * units wide. Decoration with a readable source, not a scannable code; the address prints under it.
 */
function bars(text: string) {
  const out: { x: number; w: number }[] = [];
  let x = 0;
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    for (const shift of [0, 2]) {
      const w = (((c >> shift) & 3) % 3) + 1;
      const gap = ((c >> (shift + 4)) & 1) + 1;
      out.push({ x, w });
      x += w + gap;
    }
  }
  return { out, width: x };
}

/**
 * The site footer: a receipt that rises out of a thermal printer, with the eight headline numbers.
 * The HTML receipt is the accessible copy and the layout source; WebGL draws it as a lit, curled
 * sheet on top. `current` is the entry being read; the home page passes none.
 */
export function SiteFooter({ current }: { current?: string }) {
  const { ref, state } = usePlayOnce<HTMLDivElement>(0.3);
  const reduce = useReducedMotion();
  const address = `/${current ?? "index"}.md`;
  const code = bars(address);
  const paper = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReceiptGL | null>(null);
  const first = useRef(state);
  first.current = state;
  const [gl, setGl] = useState(false);

  // Start the sheet once the fonts have loaded, since the texture is drawn from the text.
  useEffect(() => {
    let alive = true;
    void document.fonts.ready.then(() => {
      if (!alive || !canvas.current || !paper.current) return;
      scene.current = startReceiptGL({
        canvas: canvas.current,
        paper: paper.current,
        reduce,
        state: first.current,
        onLost: () => setGl(false),
      });
      setGl(!!scene.current);
    });
    return () => {
      alive = false;
      scene.current?.destroy();
      scene.current = null;
    };
    // A new page redraws the sheet: the highlighted row and the address change.
  }, [reduce, current]);

  useEffect(() => scene.current?.setState(state), [state, gl]);

  // Keyboard focus on a link of the hidden receipt draws a ring on the sheet.
  const onFocus = (e: FocusEvent) => {
    const links = [...(paper.current?.querySelectorAll("a.rc-line") ?? [])];
    scene.current?.setFocus(links.indexOf(e.target));
  };

  return (
    <footer className="site-footer" data-state={state} data-gl={gl || undefined}>
      <div className="rc-stage">
        <div className="rc-copy">
          <h2>Every number on this page has a receipt.</h2>
          <p>The runs, the rules written before them, and the places where it still fails.</p>
          <div className="cta">
            <Link
              to="/"
              hash="entries"
              className="pill white"
              onClick={onHomeSectionClick("entries")}
            >
              All eight entries
            </Link>
            <a className="pill ghost" href="/llms.txt">
              For agents: llms.txt
            </a>
          </div>
        </div>

        <div className="rc-credits">
          <span>
            {SITE.author.name} · <a href={SITE.author.url}>srijit.me</a>
          </span>
          <span>
            Built for {SITE.competition.organizer}&apos;s {SITE.competition.name} · December 2026
          </span>
          <span>
            Every page is also plain Markdown: add <code>.md</code> to its address
          </span>
        </div>

        <div className="rc-machine" ref={ref}>
          <div className="rc-feed">
            <article
              className="rc-paper"
              ref={paper}
              aria-label="The eight headline numbers"
              onFocus={onFocus}
              onBlur={() => scene.current?.setFocus(-1)}
            >
              <header className="rc-top">
                <span className="rc-mark" aria-hidden="true">
                  <Ring />
                </span>
                <b>The Record</b>
                <span>
                  {SITE.competition.organizer} · {SITE.competition.name}
                </span>
                <span>
                  Halo {SITE.halo.version} · {SITE.author.name}
                </span>
              </header>

              {GROUPS.map((group) => (
                <section key={group.name} className="rc-group">
                  <i className="rc-rule" data-rule="" aria-hidden="true" />
                  <h3>
                    <b>{group.name}</b>
                    <span>{group.unit}</span>
                  </h3>
                  <ul>
                    {group.entries.map((entry) => (
                      <li key={entry.slug}>
                        <Link
                          to="/$slug"
                          params={{ slug: entry.slug }}
                          className="rc-line"
                          aria-current={entry.slug === current ? "page" : undefined}
                        >
                          <span className="rc-slug">{entry.slug}</span>
                          <span className="rc-dots" aria-hidden="true" />
                          <span className="rc-num">
                            <span aria-hidden="true">
                              {entry.headline.from !== undefined
                                ? `${entry.headline.from} → ${entry.headline.to}`
                                : entry.headline.to}
                            </span>
                            <span className="sr-only">{said(entry)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              <i className="rc-rule" data-rule="" aria-hidden="true" />
              <dl className="rc-total">
                <div>
                  <dt>Entries</dt>
                  <dd>8</dd>
                </div>
                <div>
                  <dt>Numbers with a source</dt>
                  <dd>all</dd>
                </div>
              </dl>

              <div className="rc-code" aria-hidden="true">
                <svg viewBox={`0 0 ${code.width} 10`} preserveAspectRatio="none">
                  {code.out.map((b) => (
                    <rect key={b.x} x={b.x} y={0} width={b.w} height={10} />
                  ))}
                </svg>
                <span>{address}</span>
              </div>
              <p className="rc-thanks">Thank you for reading</p>
            </article>
          </div>

          {/* A fresh canvas for each page, so a scene never inherits another one's context. */}
          <canvas key={`${address}-${reduce}`} className="rc-gl" ref={canvas} aria-hidden="true" />

          <div className="rc-printer" aria-hidden="true">
            <span className="rc-slot" />
            <span className="rc-led" />
          </div>
          <span className="rc-bar" aria-hidden="true" />
        </div>
      </div>
    </footer>
  );
}
