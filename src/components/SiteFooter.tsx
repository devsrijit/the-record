import { Link } from "@tanstack/react-router";
import type { CSSProperties } from "react";

import { onHomeSectionClick } from "@/lib/scroll";
import { SITE } from "@/site";

import { Halo } from "./Halo";

/** Where the white circle sits in /footer/cradle.webp. The source image and the script that
    filled in its dark veins are in design/footer/cradle/, outside the site. */
const SCENE = {
  "--hx": 0.497, // ring centre, as fractions of the image's width and height
  "--hy": 0.46,
  "--d": 0.38, // ring diameter, as a fraction of the image's width
  "--top": 0.097, // the empty bands above and below the hands, as fractions of its height
  "--bottom": 0.051,
} as CSSProperties;

/**
 * The closing scene: two hands cradle the white circle, and the copy sits inside it. The image
 * is drawn twice, clipped to each hand, so the hands can move on their own as the page scrolls
 * in (see chrome.css). The scene is sized to fit the window, so the hands and the credits are
 * always seen whole.
 */
export function SiteFooter() {
  return (
    <footer className="site-footer" style={SCENE}>
      <div className="end">
        <div className="scene" aria-hidden="true">
          <img
            className="hand hand-l"
            src="/footer/cradle.webp"
            alt=""
            width={1536}
            height={1024}
          />
          <img
            className="hand hand-r"
            src="/footer/cradle.webp"
            alt=""
            width={1536}
            height={1024}
          />
          <Halo />
        </div>
        <div className="end-copy">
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
