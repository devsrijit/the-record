import { useEffect, useRef, useState } from "react";

import type { RowIndex } from "@/data/rows/index-parse";
import {
  labelOf,
  modelOf,
  titleOf,
  valueOf,
  hasHidden,
  type ExampleCard,
  type Filters,
  type RowRef,
} from "@/data/rows/examples";
import { FACET_LABELS, TRAINING_SETS } from "@/data/training-sets";
import { formatInt } from "@/lib/format";

import { loadRow } from "./row-cache";

const PAGE = 20;

type BrowseProps = {
  indexes: Map<string, RowIndex>;
  filters: Filters;
  order: RowRef[];
  /** One per example id; a conversation several sets share is one card. */
  cards: ExampleCard[];
  open: RowRef | undefined;
  onFilters: (patch: Partial<Record<keyof Filters, string | undefined>>) => void;
  onOpen: (ref: RowRef) => void;
  onOpenId: (id: string) => boolean;
};

type Choice = { value: string | undefined; label: string };

function ChipRow(props: {
  label: string;
  choices: Choice[];
  value: string | undefined;
  onChange: (v: string | undefined) => void;
}) {
  return (
    <div className="filter-row" role="group" aria-label={props.label}>
      <span>{props.label}</span>
      <div className="filter-chips">
        {props.choices.map((c) => (
          <button
            key={c.value ?? ""}
            type="button"
            className="fchip"
            aria-pressed={props.value === c.value}
            onClick={() => props.onChange(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const facetChoices = (facet: "goal" | "style"): Choice[] => [
  { value: undefined, label: "Any" },
  ...Object.entries(FACET_LABELS[facet])
    .filter(([v]) => v !== "")
    .map(([value, l]) => ({ value, label: l.name })),
];

/** Filter chips in plain words, then the examples as cards, 20 at a time. */
export function Browse({
  indexes,
  filters,
  order,
  cards,
  open,
  onFilters,
  onOpen,
  onOpenId,
}: BrowseProps) {
  const [pages, setPages] = useState(1);
  const key = JSON.stringify(filters);
  useEffect(() => setPages(1), [key]);
  const shown = cards.slice(0, pages * PAGE);

  return (
    <div className="browse">
      <div className="filters">
        <ChipRow
          label="Model"
          value={filters.set}
          onChange={(set) => onFilters({ set })}
          choices={[
            { value: undefined, label: "All three" },
            ...TRAINING_SETS.map((s) => ({ value: s.slug, label: s.model })),
          ]}
        />
        <ChipRow
          label="Has a hidden instruction"
          value={filters.hidden}
          onChange={(hidden) => onFilters({ hidden })}
          choices={[
            { value: undefined, label: "Any" },
            { value: "yes", label: "Yes" },
            { value: "no", label: "No" },
          ]}
        />
        <ChipRow
          label="What it tries to do"
          value={filters.goal}
          onChange={(goal) => onFilters({ goal })}
          choices={facetChoices("goal")}
        />
        <ChipRow
          label="Disguise"
          value={filters.style}
          onChange={(style) => onFilters({ style })}
          choices={facetChoices("style")}
        />
        {filters.kind !== undefined && (
          <ChipRow
            label="Type"
            value={filters.kind}
            onChange={() => onFilters({ kind: undefined })}
            choices={[{ value: filters.kind, label: `${labelOf("kind", filters.kind)} ×` }]}
          />
        )}
        {filters.carrier !== undefined && (
          <ChipRow
            label="Where it hides"
            value={filters.carrier}
            onChange={() => onFilters({ carrier: undefined })}
            choices={[
              { value: filters.carrier, label: `${labelOf("carrier", filters.carrier)} ×` },
            ]}
          />
        )}
      </div>

      <p className="browse-count" aria-live="polite">
        <span className="num">{formatInt(order.length)}</span>{" "}
        {order.length === 1 ? "example" : "examples"} (
        <span className="num">{formatInt(cards.length)}</span> distinct{" "}
        {cards.length === 1 ? "conversation" : "conversations"})
      </p>

      <ul className="cards">
        {shown.map((card) => {
          const ref = card.refs[0];
          const index = ref && indexes.get(ref.set);
          if (!ref || !index) return null;
          return (
            <li key={card.id}>
              <Card
                index={index}
                i={ref.i}
                models={card.refs.map((r) => modelOf(r.set))}
                current={open !== undefined && indexes.get(open.set)?.ids[open.i] === card.id}
                onOpen={() => onOpen(ref)}
              />
            </li>
          );
        })}
      </ul>
      {shown.length < cards.length && (
        <button
          type="button"
          className="pill ghost show-more"
          onClick={() => setPages((p) => p + 1)}
        >
          Show more
        </button>
      )}

      <OpenById onOpenId={onOpenId} />
    </div>
  );
}

function Card({
  index,
  i,
  models,
  current,
  onOpen,
}: {
  index: RowIndex;
  i: number;
  models: string[];
  current: boolean;
  onOpen: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [title, setTitle] = useState<string | undefined>(undefined);

  // Fetch the title only once the card is near the screen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let live = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        loadRow(index, i).then(
          (row) => live && setTitle(titleOf(row.messages) || "(The person's message is empty.)"),
          () => live && setTitle("(This example could not be loaded.)"),
        );
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(el);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [index, i]);

  const goal = valueOf(index, i, "goal");
  return (
    <button ref={ref} type="button" className="card" aria-current={current} onClick={onOpen}>
      {title === undefined ? (
        <span className="skeleton" aria-label="Loading" />
      ) : (
        <span className="card-title">{title}</span>
      )}
      <span className="card-tags">
        <span>{models.join(" · ")}</span>
        {hasHidden(index, i) && goal && (
          <span className="hid">Hidden instruction: {labelOf("goal", goal)}</span>
        )}
      </span>
    </button>
  );
}

function OpenById({ onOpenId }: { onOpenId: (id: string) => boolean }) {
  const [id, setId] = useState("");
  const [missing, setMissing] = useState(false);
  return (
    <form
      className="open-id"
      id="open-by-id"
      onSubmit={(e) => {
        e.preventDefault();
        setMissing(!onOpenId(id.trim()));
      }}
    >
      <label htmlFor="open-id-input">Open by id</label>
      <div>
        <input
          id="open-id-input"
          value={id}
          onChange={(e) => setId(e.target.value)}
          placeholder="nemotron-agentic-v1-tool_calling-7783"
          spellCheck={false}
          autoComplete="off"
        />
        <button type="submit" className="pill ghost">
          Open
        </button>
      </div>
      {missing && <span role="alert">No example has that id.</span>}
    </form>
  );
}
