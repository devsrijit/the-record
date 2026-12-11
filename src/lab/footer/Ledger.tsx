import { Link } from "@tanstack/react-router";

import { NumArrow } from "@/components/NumArrow";
import { Ring } from "@/components/Ring";

import { Credits, GROUPS, said, usePlayOnce } from "./shared";

/** Variant c: the page ends on one typographic index of the eight headline numbers. */
export function LedgerFooter({ current }: { current?: string }) {
  const { ref, state } = usePlayOnce<HTMLDivElement>(0.25);
  let n = 0;

  return (
    <footer className="site-footer fx-ledger" data-state={state}>
      <div className="lg" ref={ref}>
        <div className="lg-head">
          <h2>Every number on this page has a receipt.</h2>
          <p>
            The runs, the rules written before them, and the places where it still fails. Eight
            entries, one number each; every one opens its writeup.
          </p>
        </div>

        {GROUPS.map((group) => (
          <section key={group.name} className="lg-group" aria-label={group.name}>
            <h3>
              {group.name} <span>· {group.unit}</span>
            </h3>
            <ul className="lg-cells">
              {group.entries.map((entry) => {
                const h = entry.headline;
                const i = n++;
                return (
                  <li key={entry.slug} style={{ ["--i" as string]: i }}>
                    <Link
                      to="/$slug"
                      params={{ slug: entry.slug }}
                      className="lg-cell"
                      aria-current={entry.slug === current ? "page" : undefined}
                    >
                      <span className="lg-slug">
                        {entry.slug}
                        {entry.slug === current && <em>this page</em>}
                      </span>
                      <span className="lg-num num" aria-hidden="true">
                        {h.from !== undefined && (
                          <>
                            <span className="from">{h.from}</span>
                            <NumArrow length={0.42} />
                          </>
                        )}
                        <span>{h.to}</span>
                      </span>
                      <span className="sr-only">{said(entry)}</span>
                      <span className="lg-model">{entry.model}</span>
                      <span className="lg-go" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 14 14">
                          <path
                            d="M3 7h8M7.5 3.5 11 7l-3.5 3.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <div className="foot lg-foot">
        <span className="lg-ring" aria-hidden="true">
          <Ring />
        </span>
        <Credits />
        <a href="/llms.txt">For agents: llms.txt</a>
      </div>
    </footer>
  );
}
