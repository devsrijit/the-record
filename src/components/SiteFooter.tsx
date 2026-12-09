import { Link } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

import { LAB_DEFAULTS, useLab, useLabEnabled } from "@/lab/store";
import { onHomeSectionClick } from "@/lib/scroll";
import { SITE } from "@/site";

import { Ring } from "./Ring";

// Design-lab experiments. Development builds only: in production these are null and the imports drop out.
const LabPanel = import.meta.env.DEV ? lazy(() => import("@/lab/LabPanel")) : null;
const ParticleRing = import.meta.env.DEV ? lazy(() => import("@/lab/ParticleRing")) : null;
const HalftoneBand = import.meta.env.DEV ? lazy(() => import("@/lab/HalftoneBand")) : null;

export function SiteFooter() {
  const labOn = useLabEnabled();
  const saved = useLab();
  const lab = labOn ? saved : LAB_DEFAULTS;

  return (
    <footer className="site-footer">
      <div className="end">
        <div className="mark" aria-hidden="true">
          {ParticleRing && lab.ring === "particles" ? (
            <Suspense fallback={<Ring glow />}>
              <ParticleRing trails={lab.trails} speed={lab.speed} />
            </Suspense>
          ) : (
            <Ring glow />
          )}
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
      {HalftoneBand && lab.footer !== "current" && (
        <Suspense fallback={null}>
          <HalftoneBand footer={lab.footer} image={lab.image} cell={lab.cell} />
        </Suspense>
      )}
      {LabPanel && labOn && (
        <Suspense fallback={null}>
          <LabPanel />
        </Suspense>
      )}
    </footer>
  );
}
