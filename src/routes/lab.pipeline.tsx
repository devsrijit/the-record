import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { PrepPipeline } from "@/figures/PrepPipeline";
import { Collapse } from "@/lab/pipeline/Collapse";
import { RoundTrip } from "@/lab/pipeline/RoundTrip";
import { Sweeps } from "@/lab/pipeline/Sweeps";
import "@/lab/pipeline/lab.css";

/** Lab page, development branch only: forms of the data prep figure behind a picker. */
export const Route = createFileRoute("/lab/pipeline")({
  head: () => ({
    meta: [{ title: "Lab · data prep figure" }, { name: "robots", content: "noindex" }],
  }),
  component: PipelineLab,
});

const TITLE = "Data prep, step by step";

const VARIANTS = [
  { name: "Sweeps", render: () => <Sweeps title={TITLE} /> },
  { name: "Round trip", render: () => <RoundTrip title={TITLE} /> },
  { name: "Collapse", render: () => <Collapse title={TITLE} /> },
  { name: "Current", render: () => <PrepPipeline title={TITLE} /> },
] as const;

function PipelineLab() {
  const [current, setCurrent] = useState(0);
  const [mount, setMount] = useState(0);
  const [ready, setReady] = useState(false);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const highlight = useRef<HTMLSpanElement>(null);

  const move = useCallback(() => {
    const el = items.current[current];
    const hl = highlight.current;
    if (!el || !hl) return;
    hl.style.width = `${el.offsetWidth}px`;
    hl.style.transform = `translateX(${el.offsetLeft}px)`;
  }, [current]);

  const select = useCallback((i: number) => {
    if (i < 0 || i >= VARIANTS.length) return;
    setCurrent(i);
    setMount((m) => m + 1);
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(i + 1));
    window.history.replaceState(null, "", url);
  }, []);

  // The variant from the URL, then the slide turns on after the first paint.
  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get("v")) || 1;
    if (v >= 1 && v <= VARIANTS.length) setCurrent(v - 1);
    requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
  }, []);

  useLayoutEffect(move, [move]);

  useEffect(() => {
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [move]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number.parseInt(e.key, 10);
      if (n >= 1 && n <= VARIANTS.length) select(n - 1);
      else if (e.key === "ArrowRight") select((current + 1) % VARIANTS.length);
      else if (e.key === "ArrowLeft") select((current - 1 + VARIANTS.length) % VARIANTS.length);
      else if (e.key === "r" || e.key === "R") setMount((m) => m + 1);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, select]);

  const variant = VARIANTS[current] ?? VARIANTS[0];

  return (
    <main className="entry">
      <div className="entry-body prose" style={{ marginTop: 72, paddingBottom: 160 }}>
        <h2>Part 1: data preparation</h2>
        <p>
          Before Halo trains anything it turns raw text into packed rows of tokens. In the base
          version that happens in a few passes - tokenize everything, write that copy to disk,
          filter it, then pack it.
        </p>
        <p>My version makes the same rows with less work.</p>

        <figure className="figure" id="figure-prep-pipeline" key={mount}>
          {variant.render()}
          <figcaption>
            Halo 1.3.0 prepares data in four passes: it tokenizes every document, writes that
            tokenized copy to disk, filters the copy, then packs it into training rows. The changed
            version decides which rows to keep from the raw text first, then tokenizes only those
            (token ids only) &amp; packs them in the same pass, with one pool of workers. On the
            Qwen3-4B row that&apos;s 2,401 rows per second before &amp; 22,417 after (9.34 times,
            median of 3 jobs), with identical output rows.
          </figcaption>
        </figure>

        <p>
          The next figure on the real page is the five entries&apos; throughput, which stays as it
          is.
        </p>
      </div>

      <nav className="proto-picker" aria-label="Prototype variants" data-ready={ready || undefined}>
        <span className="proto-picker-highlight" aria-hidden="true" ref={highlight} />
        {VARIANTS.map((v, i) => (
          <button
            key={v.name}
            type="button"
            className="proto-picker-item"
            ref={(el) => {
              items.current[i] = el;
            }}
            data-active={i === current || undefined}
            aria-current={i === current ? "true" : undefined}
            onClick={() => select(i)}
          >
            {v.name}
          </button>
        ))}
        <span className="proto-picker-divider" aria-hidden="true" />
        <button
          type="button"
          className="proto-picker-item proto-picker-replay"
          aria-label="Replay animation (R)"
          onClick={() => setMount((m) => m + 1)}
        >
          ↻
        </button>
      </nav>
    </main>
  );
}
