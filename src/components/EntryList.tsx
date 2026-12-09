import { Link } from "@tanstack/react-router";

import { finetunes, optimizations } from "@/content/entries";
import type { EntryMeta } from "@/content/schema";
import { NumArrow } from "@/components/NumArrow";

/** The eight entries in two groups. `current` marks the page the reader is on. */
export function EntryList({ current }: { current?: string }) {
  return (
    <div className="entries">
      <h3 className="group">
        Fine-tuning <span>· attacks that got through, of 949</span>
      </h3>
      {finetunes.map((entry) => (
        <EntryRow key={entry.slug} entry={entry} current={current === entry.slug} />
      ))}
      <h3 className="group">
        Optimization <span>· data prep speedup</span>
      </h3>
      {optimizations.map((entry) => (
        <EntryRow key={entry.slug} entry={entry} current={current === entry.slug} />
      ))}
    </div>
  );
}

function EntryRow({ entry, current }: { entry: EntryMeta; current: boolean }) {
  const { headline } = entry;
  return (
    <Link
      to="/$slug"
      params={{ slug: entry.slug }}
      className="entry-row"
      aria-current={current ? "page" : undefined}
    >
      <span className="t">{entry.slug}</span>
      <span className="d">
        {entry.model} · {entry.dek}
      </span>
      <span className="k num">
        <span className="sr-only">{headline.label}: </span>
        {headline.from !== undefined && (
          <>
            {headline.from}
            <NumArrow length={0.42} />
            <span className="sr-only"> to </span>
          </>
        )}
        {headline.to}
      </span>
      <span className="go" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 14 14">
          <path
            d="M3 7h8M7.5 3.5 11 7l-3.5 3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    </Link>
  );
}
