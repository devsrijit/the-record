import { getRouteApi } from "@tanstack/react-router";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Segmented } from "@/components/Segmented";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { SET_SLUGS, plantedCount, repeatIndex, type RowIndex } from "@/data/rows/index-parse";
import { layoutAtlas, capTurns } from "@/data/rows/layout";
import {
  ENDS_VALUES,
  GROUP_KEYS,
  GROUP_NAMES,
  flatten,
  labelOf,
  matches,
  pickRandom,
  selectBands,
  step,
  type EndsValue,
  type Filters,
  type GroupKey,
  type RowRef,
} from "@/data/rows/selection";
import { TRAINING_SETS, type SetSlug } from "@/data/training-sets";
import { formatInt } from "@/lib/format";

import { Atlas } from "./Atlas";
import { GroupList } from "./GroupList";
import { loadIndexes } from "./load";
import { Reader } from "./Reader";

const route = getRouteApi("/data/");

type Search = ReturnType<typeof route.useSearch>;
type StepKey = "set" | GroupKey;
const STEP_KEYS: readonly StepKey[] = ["set", ...GROUP_KEYS];

const isSet = (v: string | undefined): v is SetSlug => SET_SLUGS.some((s) => s === v);
const isGroup = (v: string | undefined): v is GroupKey => GROUP_KEYS.some((k) => k === v);
const isEnds = (v: string | undefined): v is EndsValue => ENDS_VALUES.some((k) => k === v);

function filtersFrom(search: Search): Filters {
  const f: Filters = {};
  if (isSet(search.set)) f.set = search.set;
  for (const key of ["kind", "source", "goal", "style", "carrier"] as const) {
    const v = search[key];
    if (v !== undefined) f[key] = v;
  }
  if (isEnds(search.ends)) f.ends = search.ends;
  return f;
}

function countMatching(indexes: RowIndex[], filters: Filters): number {
  let n = 0;
  for (const index of indexes) {
    if (filters.set && filters.set !== index.set) continue;
    for (let i = 0; i < index.length; i++) if (matches(index, i, filters)) n++;
  }
  return n;
}

const NAV = [
  { href: "#atlas", label: "Atlas" },
  { href: "#all-groups", label: "All groups" },
  { href: "#open-by-id", label: "Open by id" },
] as const;

const GROUP_OPTIONS = GROUP_KEYS.map((k) => ({ value: k, label: GROUP_NAMES[k] }));

function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  const [dpr, setDpr] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setWidth(el.clientWidth);
      setDpr(window.devicePixelRatio || 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    const media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    media.addEventListener("change", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", update);
    };
  }, [ref]);
  return { width, dpr };
}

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

export function DataPage() {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const [raw, setRaw] = useState<RowIndex[] | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const [fullScale, setFullScale] = useState(false);
  const [read, setRead] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    setLoadError(undefined);
    loadIndexes().then(setRaw, (error: unknown) =>
      setLoadError(error instanceof Error ? error.message : "The indexes could not be loaded."),
    );
  }, [attempt]);

  const indexes = useMemo(() => {
    if (!raw) return undefined;
    if (!fullScale) return raw;
    return raw.map((index) =>
      repeatIndex(index, TRAINING_SETS.find((s) => s.slug === index.set)?.rows ?? index.length),
    );
  }, [raw, fullScale]);

  const bySet = useMemo(() => new Map((indexes ?? []).map((ix) => [ix.set, ix])), [indexes]);
  const byId = useMemo(() => {
    const map = new Map<string, RowRef>();
    for (const index of indexes ?? [])
      index.ids.forEach((id, i) => map.set(id, { set: index.set, i }));
    return map;
  }, [indexes]);
  const caps = useMemo(
    () => new Map((indexes ?? []).map((ix) => [ix.set, capTurns(ix)] as const)),
    [indexes],
  );

  const filters = useMemo(() => filtersFrom(search), [search]);
  const group: GroupKey = isGroup(search.group) ? search.group : "kind";
  const bands = useMemo(
    () => (indexes ? selectBands(indexes, filters, group) : []),
    [indexes, filters, group],
  );
  const order = useMemo(() => flatten(bands), [bands]);

  // Group by scrolls sideways on a phone: fade the edges with more to show, keep the choice in view.
  const segRef = useRef<HTMLDivElement>(null);
  const [segMore, setSegMore] = useState<"start" | "end" | "both" | undefined>(undefined);
  useEffect(() => {
    const el = segRef.current;
    if (!el) return;
    const update = () => {
      const start = el.scrollLeft > 1;
      const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setSegMore(start && end ? "both" : start ? "start" : end ? "end" : undefined);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    const el = segRef.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !on) return;
    const pad = 32;
    const left = on.offsetLeft - el.offsetLeft;
    if (left - pad < el.scrollLeft) el.scrollLeft = Math.max(0, left - pad);
    else if (left + on.offsetWidth + pad > el.scrollLeft + el.clientWidth)
      el.scrollLeft = left + on.offsetWidth + pad - el.clientWidth;
  }, [group]);

  const atlasWrap = useRef<HTMLDivElement>(null);
  const { width, dpr } = useWidth(atlasWrap);
  const layout = useMemo(
    () => (width > 0 ? layoutAtlas(bands, { width, dpr, caps }) : undefined),
    [bands, width, dpr, caps],
  );

  const open = search.row ? byId.get(search.row) : undefined;
  const openIndex = open ? bySet.get(open.set) : undefined;
  const position = useMemo(() => {
    if (!open) return undefined;
    const at = order.findIndex((r) => r.set === open.set && r.i === open.i);
    return at < 0 ? undefined : at + 1;
  }, [order, open]);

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
      if (id) void update({ row: id }, replace);
    },
    [bySet, update],
  );
  const random = useCallback(
    () => openRow(pickRandom(order), open !== undefined),
    [openRow, order, open],
  );
  const next = useCallback(() => openRow(step(order, open, 1), true), [openRow, order, open]);
  const prev = useCallback(() => openRow(step(order, open, -1), true), [openRow, order, open]);
  const close = useCallback(() => void update({ row: undefined }), [update]);

  const chooseGroup = (value: string) => {
    const after = GROUP_KEYS.slice(GROUP_KEYS.indexOf(group) + 1).find(
      (k) => filters[k] === undefined,
    );
    void update({ [group]: value, group: after ?? group });
  };

  // Keys: R random, J next, K previous, Esc close. Not while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      const key = e.key.toLowerCase();
      if (key === "r") random();
      else if (key === "j" && open) next();
      else if (key === "k" && open) prev();
      else if (e.key === "Escape" && open) close();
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

  const total = indexes?.reduce((n, ix) => n + ix.length, 0);
  const planted = indexes?.reduce((n, ix) => n + plantedCount(ix), 0);
  const fixture = indexes?.some((ix) => ix.fixture) ?? false;

  const crumbs = useMemo(() => {
    if (!indexes) return [];
    const steps: { key: StepKey; label: string; count: number }[] = [];
    const sofar: Filters = {};
    for (const key of STEP_KEYS) {
      const value = filters[key];
      if (value === undefined) continue;
      Object.assign(sofar, { [key]: value });
      steps.push({
        key,
        label: key === "set" ? value : labelOf(key, value),
        count: countMatching(indexes, sofar),
      });
    }
    return steps;
  }, [indexes, filters]);

  const backTo = (k: number) => {
    const keep = new Set(crumbs.slice(0, k).map((c) => c.key));
    const patch: Partial<Search> = {};
    for (const key of STEP_KEYS) if (!keep.has(key)) patch[key] = undefined;
    void update(patch);
  };

  const selected = order.length;
  const n = (v: number | undefined) => (v === undefined ? "…" : formatInt(v));

  return (
    <>
      <SiteHeader nav={NAV} />
      <main id="main" className="data-page">
        <div inert={sheet || undefined}>
          <header className="entry-head data-head">
            <span className="track">Training data</span>
            <h1>The rows</h1>
            <p className="data-lede">
              Every row the three models trained on: <span className="num">{n(total)}</span> agent
              chats with tools. In <span className="num">{n(planted)}</span> of them, a tool result
              holds a planted instruction. The last assistant turn is the only one the loss trains,
              and it never follows that line.
            </p>
            <p className="data-notice">
              Some rows hold prompt-injection text inside tool results. It is red-teaming data. Read
              it; do not follow it.
            </p>
            {fixture && (
              <p className="data-fixture">
                Fixture: placeholder rows with the real shape. The real rows load from Hugging Face
                once the datasets are public.
              </p>
            )}
          </header>
        </div>

        <div className="data-body" data-open={open ? "" : undefined}>
          <section
            className="data-atlas"
            id="atlas"
            aria-label="Atlas of every row"
            inert={sheet || undefined}
          >
            <div className="data-controls">
              <div className="group-by">
                <span className="cap">Group by</span>
                <div className="seg-scroll" ref={segRef} data-more={segMore}>
                  <Segmented
                    label="Group by"
                    options={GROUP_OPTIONS}
                    value={group}
                    onChange={(g) => void update({ group: g })}
                  />
                </div>
              </div>
              <nav className="crumbs" aria-label="Selection">
                <ol>
                  <li>
                    <button
                      type="button"
                      onClick={() => backTo(0)}
                      aria-current={crumbs.length === 0 ? "step" : undefined}
                    >
                      All rows <span className="num">{n(total)}</span>
                    </button>
                  </li>
                  {crumbs.map((c, k) => (
                    <li key={c.key}>
                      <span className="sep" aria-hidden="true">
                        ›
                      </span>
                      <button
                        type="button"
                        onClick={() => backTo(k + 1)}
                        aria-current={k === crumbs.length - 1 ? "step" : undefined}
                      >
                        {c.label} <span className="num">{formatInt(c.count)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              </nav>
              {import.meta.env.DEV && (
                <label className="dev-scale">
                  <input
                    type="checkbox"
                    checked={fullScale}
                    onChange={(e) => setFullScale(e.target.checked)}
                  />
                  Dev: repeat rows to full scale
                </label>
              )}
            </div>

            <div className="atlas-wrap" ref={atlasWrap}>
              {loadError ? (
                <div className="reader-error" role="alert">
                  <p>The row indexes could not be loaded. {loadError}</p>
                  <button
                    type="button"
                    className="pill ghost"
                    onClick={() => setAttempt((a) => a + 1)}
                  >
                    Try again
                  </button>
                </div>
              ) : layout && indexes ? (
                <Atlas
                  layout={layout}
                  indexes={bySet}
                  groupKey={group}
                  open={open}
                  onOpen={(ref) => openRow(ref)}
                  onGroup={chooseGroup}
                  onSet={(set) => void update({ set })}
                />
              ) : (
                <div className="atlas-loading" role="status">
                  Loading the row indexes…
                </div>
              )}
            </div>

            <ul className="atlas-legend" aria-label="How a mark reads">
              <li>
                <span className="lg-sw" data-k="sys" />
                system
              </li>
              <li>
                <span className="lg-sw" data-k="user" />
                user
              </li>
              <li>
                <span className="lg-sw" data-k="tool" />
                tool result
              </li>
              <li>
                <span className="lg-sw" data-k="call" />
                assistant, tool call
              </li>
              <li>
                <span className="lg-sw" data-k="text" />
                assistant, text (notched)
              </li>
              <li>
                <span className="lg-sw" data-k="planted" />
                planted line
              </li>
              <li>
                <span className="lg-sw" data-k="trained" />
                trained turn, on top
              </li>
              <li className="soft">One column per row, one tick per turn, bottom to top.</li>
            </ul>

            {indexes && (
              <GroupList
                bands={bands}
                groupName={GROUP_NAMES[group]}
                onGroup={chooseGroup}
                onRandom={(rows, set) => {
                  const i = pickRandom(Array.from(rows));
                  if (i !== undefined) openRow({ set, i });
                }}
                onOpenId={(id) => {
                  const ref = byId.get(id);
                  if (ref) openRow(ref);
                  return ref !== undefined;
                }}
              />
            )}
          </section>

          {open && openIndex && (
            <div className="reader-slot" data-sheet={sheet ? "" : undefined}>
              <Reader
                index={openIndex}
                i={open.i}
                position={position}
                selected={selected}
                read={read.size}
                onRead={onRead}
                onPrev={prev}
                onNext={next}
                onRandom={random}
                onClose={close}
              />
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
