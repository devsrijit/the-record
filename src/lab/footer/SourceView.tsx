import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { NumArrow } from "@/components/NumArrow";
import type { EntryMeta } from "@/content/schema";
import { SITE } from "@/site";

import { Credits, HOST, usePlayOnce } from "./shared";

/** The first lines of the page's Markdown, built the same way the `.md` route builds them. */
function sourceLines(entry: EntryMeta) {
  const h = entry.headline;
  return [
    `# ${entry.title}`,
    "",
    `> ${entry.summary}`,
    "",
    `- Track: \`${entry.slug}\``,
    `- Base model: \`${entry.baseModel}\` (${entry.model})`,
    `- Headline: ${h.from !== undefined ? `${h.from} → ${h.to}` : h.to} (${h.label})`,
    `- Author: ${SITE.author.name}`,
    `- Built with: Halo ${SITE.halo.version}`,
    `- Page: ${SITE.url}/${entry.slug}`,
    `- Updated: ${entry.updated}`,
  ];
}

/** Marks the Markdown syntax in one line: the markers in pink, code in a lighter ink. */
function Line({ text }: { text: string }) {
  const m = /^(#+ |> |- )?(.*)$/.exec(text)!;
  const parts = (m[2] ?? "").split(/(`[^`]+`)/);
  return (
    <span className="sv-line" data-kind={m[1]?.trim()}>
      {m[1] && <i>{m[1]}</i>}
      {parts.map((p, i) => (p.startsWith("`") ? <code key={i}>{p}</code> : p))}
      {"\n"}
    </span>
  );
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/** The divider only works with room for two panes; a phone gets the Page / Markdown switch. */
const wide = () => window.matchMedia("(min-width: 721px)").matches;

/** Variant b: the end of the page shows the page as an agent reads it, behind a divider. */
export function SourceFooter({ entry }: { entry: EntryMeta }) {
  const { ref, state } = usePlayOnce<HTMLDivElement>(0.5);
  // Where the divider sits, in percent of the frame from the left. The server shows a split.
  const [cut, setCut] = useState(50);
  const touched = useRef(false);
  const panes = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const command = `curl -s ${SITE.url}/${entry.slug}.md`;

  // First time in view: start fully rendered, then sweep once to the middle to show the trick.
  useEffect(() => {
    if (state === "start") setCut(100);
    if (state !== "play") return;
    const from = 100;
    const to = wide() ? 50 : 0;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      if (touched.current) return;
      const t = Math.min(1, (now - t0) / 1300);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      setCut(from + (to - from) * e);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const follow = (clientX: number) => {
    const box = panes.current?.getBoundingClientRect();
    if (!box) return;
    setCut(clamp(((clientX - box.left) / box.width) * 100));
  };

  const pick = (to: number) => {
    touched.current = true;
    setCut(to);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!wide()) return;
    touched.current = true;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    follow(e.clientX);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) follow(e.clientX);
  };

  const onUp = () => setDragging(false);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    touched.current = true;
    setCut((c) => clamp(c + by));
  };

  const copy = () => {
    void navigator.clipboard?.writeText(command).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  const h = entry.headline;

  return (
    <footer className="site-footer fx-source">
      <div className="sv-head">
        <h2>Every page is also plain Markdown.</h2>
        <p>
          The same page twice: as you read it, and as an agent reads it, word for word.
          <span className="sv-hint"> Drag the line between them.</span>
        </p>
      </div>

      <div className="sv-frame" ref={ref}>
        <div className="sv-bar">
          <span className="sv-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="sv-address">
            {HOST}/{entry.slug}
            <b data-on={cut < 99 || undefined}>.md</b>
          </span>
        </div>

        <div className="seg sv-switch" role="group" aria-label="Show">
          <button type="button" aria-pressed={cut >= 50} onClick={() => pick(100)}>
            Page
          </button>
          <button type="button" aria-pressed={cut < 50} onClick={() => pick(0)}>
            Markdown
          </button>
        </div>

        <div
          className="sv-panes"
          data-dragging={dragging || undefined}
          ref={panes}
          style={{ ["--cut" as string]: cut }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div className="sv-rendered" aria-hidden="true">
            <div className="sv-in">
              <p className="sv-track">{entry.slug}</p>
              <p className="sv-title">{entry.title}</p>
              <p className="sv-num num">
                {h.from !== undefined && (
                  <>
                    <span className="from">{h.from}</span>
                    <NumArrow length={0.42} />
                  </>
                )}
                <span>{h.to}</span>
              </p>
              <p className="sv-label">{h.label}</p>
              <p className="sv-summary">{entry.summary}</p>
            </div>
          </div>

          <div className="sv-source">
            <pre className="sv-in" aria-label={`The first lines of /${entry.slug}.md`}>
              {sourceLines(entry).map((line, i) => (
                <Line key={i} text={line} />
              ))}
            </pre>
          </div>

          <div
            className="sv-handle"
            role="slider"
            tabIndex={0}
            aria-label="Divider between the page and its Markdown"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(cut)}
            aria-valuetext={`${Math.round(100 - cut)}% Markdown`}
            onKeyDown={onKey}
          >
            <span aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 14 14">
                <path
                  d="M5 3.5 1.5 7 5 10.5M9 3.5 12.5 7 9 10.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>
        </div>
      </div>

      <div className="sv-cmd">
        <code>
          <span aria-hidden="true">$ </span>
          {command}
        </code>
        <button type="button" className="pill ghost" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </button>
        <a className="pill ghost" href="/llms.txt">
          Every entry: llms.txt
        </a>
      </div>

      <div className="foot">
        <Credits />
      </div>
    </footer>
  );
}
