import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function Chevron() {
  return (
    <svg
      className="disclosure-chevron"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m4 6 4 4 4-4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Measure actual text lines (including rich-text spacing), never clip through a glyph. */
export function Foldable({
  lines,
  className,
  children,
}: {
  lines: number;
  className: string;
  children: ReactNode;
}) {
  const id = useId();
  const inner = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | undefined>(undefined);
  const [size, setSize] = useState({ full: 0, folded: 0 });
  const [animate, setAnimate] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const check = () => {
      const top = el.getBoundingClientRect().top;
      const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight) || 24;
      const limit = lines * lineHeight;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const bottoms: number[] = [];
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const rect of range.getClientRects?.() ?? [])
          if (rect.width > 0) bottoms.push(rect.bottom - top);
      }
      const full = el.scrollHeight;
      const fits = bottoms.filter((bottom) => bottom + 4 <= limit);
      const folded = fits.length ? Math.min(full, Math.max(...fits) + 4) : full;
      setSize((old) => (old.full === full && old.folded === folded ? old : { full, folded }));
    };
    check();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(check);
    observer?.observe(el);
    document.fonts?.ready.then(check);
    return () => observer?.disconnect();
  }, [children, lines]);
  const foldable = size.full > size.folded + 8;
  const folded = foldable && !open;
  const toggle = (event: React.MouseEvent<HTMLButtonElement>) => {
    setAnimate(event.detail > 0);
    if (!open) anchor.current = viewport.current?.getBoundingClientRect().top;
    setOpen((value) => !value);
    if (open && viewport.current && anchor.current !== undefined) {
      const delta = viewport.current.getBoundingClientRect().top - anchor.current;
      window.scrollBy({ top: delta, behavior: "instant" });
    }
  };
  return (
    <>
      <div
        id={id}
        ref={viewport}
        className="foldable"
        data-folded={folded ? "" : undefined}
        data-animate={animate ? "" : undefined}
        style={{ height: size.full ? (folded ? size.folded : size.full) : undefined }}
      >
        <div ref={inner} className={className}>
          {children}
        </div>
      </div>
      {foldable && (
        <button
          type="button"
          className="inline-fold"
          aria-controls={id}
          aria-expanded={open}
          onClick={toggle}
        >
          <span>{open ? "Show less" : "Show more"}</span>
          <Chevron />
        </button>
      )}
    </>
  );
}
