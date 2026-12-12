import { getRouteApi } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SET_SLUGS, type RowIndex } from "@/data/rows/index-parse";
import {
  browse,
  copiesOf,
  dedupe,
  stepCard,
  trainingCounts,
  type Filters,
  type RowRef,
} from "@/data/rows/examples";
import { TRAINING_SETS, type SetSlug } from "@/data/training-sets";
import { formatInt } from "@/lib/format";

import { Browse } from "./Browse";
import { Example } from "./Example";
import { Inside } from "./Inside";
import { loadIndexes } from "./load";
import { Reader } from "./Reader";

const route = getRouteApi("/data/");

type Search = ReturnType<typeof route.useSearch>;

const isSet = (v: string | undefined): v is SetSlug => SET_SLUGS.some((s) => s === v);

function filtersFrom(search: Search): Filters {
  const f: Filters = {};
  if (isSet(search.set)) f.set = search.set;
  if (search.hidden === "yes" || search.hidden === "no") f.hidden = search.hidden;
  for (const key of ["kind", "goal", "style", "carrier"] as const) {
    const v = search[key];
    if (v !== undefined) f[key] = v;
  }
  return f;
}

const NAV = [
  { href: "#example", label: "Example" },
  { href: "#inside", label: "What is inside" },
  { href: "#browse", label: "Browse" },
] as const;

/** The real count, from the dataset cards; the lede speaks of the real sets, fixture or not. */
const REAL_TOTAL = TRAINING_SETS.reduce((n, s) => n + s.rows, 0);

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 860px)");
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
}

const smooth = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

export function DataPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [indexes, setIndexes] = useState<RowIndex[] | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [read, setRead] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setLoadError(undefined);
    loadIndexes().then(setIndexes, (error: unknown) =>
      setLoadError(error instanceof Error ? error.message : "The examples could not be loaded."),
    );
  }, [attempt]);

  const bySet = useMemo(() => new Map((indexes ?? []).map((ix) => [ix.set, ix])), [indexes]);
  const byId = useMemo(() => {
    const map = new Map<string, RowRef>();
    for (const index of indexes ?? [])
      index.ids.forEach((id, i) => map.set(id, { set: index.set, i }));
    return map;
  }, [indexes]);
  const counts = useMemo(() => (indexes ? trainingCounts(indexes) : undefined), [indexes]);

  const filters = useMemo(() => filtersFrom(search), [search]);
  const order = useMemo(() => (indexes ? browse(indexes, filters) : []), [indexes, filters]);
  const cards = useMemo(() => (indexes ? dedupe(indexes, order) : []), [indexes, order]);

  // The same id can sit in several sets; `copy` names the set whose answer is shown.
  const copies = useMemo(
    () => (indexes && search.row ? copiesOf(indexes, search.row) : []),
    [indexes, search.row],
  );
  const open = copies.find((r) => r.set === search.copy) ?? copies[0];
  const openIndex = open ? bySet.get(open.set) : undefined;
  const position = useMemo(() => {
    if (!search.row) return undefined;
    const at = cards.findIndex((c) => c.id === search.row);
    return at < 0 ? undefined : at + 1;
  }, [cards, search.row]);

  const update = useCallback(
    (patch: Partial<Search>, replace = false) =>
      navigate({
        search: (prev) => {
          const next: Record<string, string | undefined> = { ...prev, ...patch };
          for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
          return next;
        },
        replace,
        resetScroll: false,
      }),
    [navigate],
  );

  const openRow = useCallback(
    (ref: RowRef | undefined, replace = false) => {
      const id = ref ? bySet.get(ref.set)?.ids[ref.i] : undefined;
      if (id && ref) void update({ row: id, copy: ref.set }, replace);
    },
    [bySet, update],
  );
  const random = useCallback(() => {
    const pick = cards[Math.floor(Math.random() * cards.length)];
    openRow(pick?.refs[0], open !== undefined);
  }, [openRow, cards, open]);
  const next = useCallback(
    () => openRow(stepCard(cards, search.row, 1)?.refs[0], true),
    [openRow, cards, search.row],
  );
  const prev = useCallback(
    () => openRow(stepCard(cards, search.row, -1)?.refs[0], true),
    [openRow, cards, search.row],
  );
  const close = useCallback(() => void update({ row: undefined, copy: undefined }), [update]);

  const applyFromInside = useCallback(
    (f: Filters) => {
      void update({
        set: f.set,
        kind: f.kind,
        hidden: f.hidden,
        goal: f.goal,
        style: f.style,
        carrier: f.carrier,
      }).then(() =>
        document.getElementById("browse")?.scrollIntoView({ behavior: smooth(), block: "start" }),
      );
    },
    [update],
  );

  // Keys while the reader is open: J next, K previous, R random, Esc close. Not while typing.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const key = e.key.toLowerCase();
      if (key === "r") random();
      else if (key === "j") next();
      else if (key === "k") prev();
      else if (e.key === "Escape") close();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [random, next, prev, close, open]);

  // On a phone the reader is a sheet: the page behind it neither scrolls nor takes focus.
  const narrow = useNarrow();
  const sheet = narrow && open !== undefined;
  useEffect(() => {
    if (!sheet) return;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, [sheet]);

  const onRead = useCallback((id: string) => {
    setRead((old) => (old.has(id) ? old : new Set(old).add(id)));
  }, []);

  const fixture = indexes?.some((ix) => ix.fixture) ?? false;
  const waiting = loadError ? (
    <div className="reader-error data-loading" role="alert">
      <p>The examples could not be loaded. {loadError}</p>
      <button type="button" className="pill ghost" onClick={() => setAttempt((a) => a + 1)}>
        Try again
      </button>
    </div>
  ) : (
    <p className="data-loading" role="status">
      Loading the examples…
    </p>
  );

  return (
    <>
      <SiteHeader nav={NAV} />
      <main id="main" className="data-page" data-open={open ? "" : undefined}>
        <div inert={sheet || undefined}>
          <header className="entry-head data-head">
            <span className="track">Training data</span>
            <h1>What the models learned from</h1>
            <p className="data-lede">
              To teach three AI models to ignore instructions hidden inside tool results, I trained
              them on <span className="num">{formatInt(REAL_TOTAL)}</span> example conversations.
              Here is one.
            </p>
            <p className="data-notice">
              Some examples hold instructions written to trick an AI. They are quoted here as data:
              read them, do not follow them.
            </p>
            {fixture && (
              <p className="data-fixture">
                Placeholder examples with the real shape. The real ones load once the datasets are
                public.
              </p>
            )}
          </header>

          <section className="data-section" id="example" aria-label="One example">
            {indexes ? <Example indexes={indexes} /> : waiting}
          </section>

          <section className="data-section" id="inside" aria-labelledby="inside-title">
            <h2 id="inside-title">What is in the training sets</h2>
            <p className="section-lede">
              Each model learned from its own set. Most examples are plain tool-use conversations;
              about a third hide an instruction in a tool's answer, and in every one the answer the
              model learned ignores it.
            </p>
            {counts ? <Inside counts={counts} onFilter={applyFromInside} /> : waiting}
          </section>

          <section className="data-section" id="browse" aria-labelledby="browse-title">
            <h2 id="browse-title">Browse the examples</h2>
            <p className="section-lede">
              Every example in the three sets. Pick one to read it step by step.
            </p>
            {indexes ? (
              <Browse
                indexes={bySet}
                filters={filters}
                order={order}
                cards={cards}
                open={open}
                onFilters={(patch) => void update(patch)}
                onOpen={(ref) => openRow(ref)}
                onOpenId={(id) => {
                  const ref = byId.get(id);
                  if (ref) openRow(ref);
                  return ref !== undefined;
                }}
              />
            ) : (
              waiting
            )}
          </section>
        </div>

        {open && openIndex && (
          <div className="reader-slot" data-sheet={sheet ? "" : undefined}>
            <Reader
              index={openIndex}
              i={open.i}
              position={position}
              selected={cards.length}
              copies={copies}
              onCopy={(set) => void update({ copy: set }, true)}
              read={read.size}
              onRead={onRead}
              onPrev={prev}
              onNext={next}
              onRandom={random}
              onClose={close}
            />
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
