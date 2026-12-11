import { Link } from "@tanstack/react-router";

import { Ring } from "@/components/Ring";
import { onHomeSectionClick } from "@/lib/scroll";
import { SITE } from "@/site";

import { Credits, GROUPS, said, usePlayOnce } from "./shared";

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

/** Variant a: the closing block is a receipt that prints the eight headline numbers. */
export function ReceiptFooter({ current, path }: { current?: string; path: string }) {
  const { ref, state } = usePlayOnce<HTMLDivElement>();
  const code = bars(`${path}.md`);

  return (
    <footer className="site-footer fx-receipt" data-state={state}>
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

        <div className="rc-printer" ref={ref}>
          <div className="rc-slot" aria-hidden="true" />
          <div className="rc-feed">
            <article className="rc-paper" aria-label="The eight headline numbers">
              <header className="rc-top">
                <span className="rc-mark" aria-hidden="true">
                  <Ring />
                </span>
                <b>The Record</b>
                <span>
                  {SITE.competition.organizer} · {SITE.competition.name}
                </span>
                <span>Halo {SITE.halo.version} · December 2026</span>
              </header>

              {GROUPS.map((group) => (
                <section key={group.name} className="rc-group">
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
                <span>{`${path}.md`}</span>
              </div>
              <p className="rc-thanks">Thank you for reading</p>
            </article>
          </div>
        </div>
      </div>

      <div className="foot">
        <Credits />
      </div>
    </footer>
  );
}
