import { Link } from "@tanstack/react-router";

import { onHomeSectionClick } from "@/lib/scroll";
import { SITE } from "@/site";

import { Ring } from "./Ring";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="end">
        <div className="mark" aria-hidden="true">
          <Ring glow />
        </div>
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
      <div className="foot">
        <span>
          {SITE.author.name} · <a href={SITE.author.url}>srijit.me</a>
        </span>
        <span>
          Built for {SITE.competition.organizer}'s {SITE.competition.name} · December 2026
        </span>
        <span>
          Every page is also plain Markdown: add <code>.md</code> to its address
        </span>
      </div>
    </footer>
  );
}
