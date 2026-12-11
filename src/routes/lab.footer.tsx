import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { EntryList } from "@/components/EntryList";
import { SiteFooter } from "@/components/SiteFooter";
import { findEntry } from "@/content/entries";
import { LedgerFooter } from "@/lab/footer/Ledger";
import { ReceiptFooter } from "@/lab/footer/Receipt";
import { SourceFooter } from "@/lab/footer/SourceView";
import "@/lab/footer/footer-lab.css";

/** Lab page, footer branch only: the end of an entry page with each closing block under it. */
export const Route = createFileRoute("/lab/footer")({
  head: () => ({
    meta: [{ title: "Lab · prefooter and footer" }, { name: "robots", content: "noindex" }],
  }),
  component: FooterLab,
});

const ENTRY = findEntry("opt-hf")!;

const VARIANTS = [
  { name: "Receipt", render: () => <ReceiptFooter current={ENTRY.slug} path={`/${ENTRY.slug}`} /> },
  { name: "Source view", render: () => <SourceFooter entry={ENTRY} /> },
  { name: "Ledger", render: () => <LedgerFooter current={ENTRY.slug} /> },
  { name: "Current", render: () => <SiteFooter /> },
] as const;

function FooterLab() {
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
      // A focused slider owns the arrow keys.
      if (t.getAttribute("role") === "slider") return;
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
    <>
      <main>
        <article className="entry-lab-end">
          <div className="entry-body prose" style={{ marginTop: 96 }}>
            <h2>What I used from others</h2>
            <p>
              The Halo team&apos;s benchmark kit did most of the measuring for me, and the gigatoken
              encoder already shipped in the Halo image. The rest is mine, and so are the mistakes.
            </p>
          </div>
          <p className="agent-note">
            Reading this with an agent? The same writeup is plain Markdown at{" "}
            <a href={`/${ENTRY.slug}.md`}>/{ENTRY.slug}.md</a>, and every entry is listed in{" "}
            <a href="/llms.txt">/llms.txt</a>.
          </p>
        </article>
        {variant.name === "Current" && (
          <section className="entry-more" aria-labelledby="more-title">
            <h2 id="more-title">All eight entries</h2>
            <EntryList current={ENTRY.slug} />
          </section>
        )}
      </main>

      <div key={mount}>{variant.render()}</div>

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
    </>
  );
}
