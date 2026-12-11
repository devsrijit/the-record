import { Link } from "@tanstack/react-router";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { finetunes, optimizations } from "@/content/entries";
import type { EntryMeta } from "@/content/schema";
import { onHashLinkClick, onHomeSectionClick } from "@/lib/scroll";

import { NumArrow } from "./NumArrow";

/** Wait this long on the trigger before opening, so a pointer passing over it does nothing. */
const OPEN_DELAY = 90;
/** Wait this long before closing, so the pointer can travel from the trigger to the panel. */
const CLOSE_DELAY = 160;

/**
 * The header's "Entries" link, with a panel of all eight entries that opens on hover. The link
 * itself still goes to the entries section. With a keyboard, Arrow Down opens the panel and moves
 * into it, and Escape closes it. On touch screens the panel never opens: a tap follows the link.
 */
export function EntriesMenu({ href, label }: { href: string; label: string }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLAnchorElement>(null);
  const panelId = useId();

  const later = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), delay);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Close on a click anywhere else.
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  const onEnter = (event: PointerEvent) => {
    if (event.pointerType === "mouse") later(true, OPEN_DELAY);
  };
  const onLeave = (event: PointerEvent) => {
    if (event.pointerType === "mouse") later(false, CLOSE_DELAY);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && open) {
      setOpen(false);
      trigger.current?.focus();
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const items = [...(root.current?.querySelectorAll<HTMLElement>(".em-panel a") ?? [])];
      if (!items.length) return;
      event.preventDefault();
      if (!open) {
        window.clearTimeout(timer.current);
        setOpen(true);
        // The panel is inert until the open state renders.
        requestAnimationFrame(() => items[0]?.focus());
        return;
      }
      const at = items.indexOf(document.activeElement as HTMLElement);
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(at + step + items.length) % items.length]?.focus();
    }
  };

  // Leaving the menu with Tab closes it.
  const onBlur = (event: FocusEvent) => {
    if (!root.current?.contains(event.relatedTarget as Node)) setOpen(false);
  };

  const close = () => setOpen(false);

  return (
    <span
      className="em"
      ref={root}
      data-open={open || undefined}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      <a
        ref={trigger}
        href={href}
        onClick={(event) => {
          close();
          onHashLinkClick(event);
        }}
        aria-expanded={open}
        aria-controls={panelId}
      >
        {label}
      </a>
      <div className="em-panel" id={panelId} inert={!open}>
        <Group
          title="Fine-tuning"
          note="attacks that got through, of 949"
          list={finetunes}
          onPick={close}
        />
        <Group title="Optimization" note="data prep speedup" list={optimizations} onPick={close} />
        <Link
          to="/"
          hash="entries"
          className="em-all"
          onClick={(event) => {
            close();
            onHomeSectionClick("entries")(event);
          }}
        >
          All eight entries, with their results
          <Arrow />
        </Link>
      </div>
    </span>
  );
}

function Group({
  title,
  note,
  list,
  onPick,
}: {
  title: string;
  note: string;
  list: EntryMeta[];
  onPick: () => void;
}) {
  return (
    <div className="em-group">
      <p className="em-k">
        {title} <span>· {note}</span>
      </p>
      {list.map((entry) => (
        <Link
          key={entry.slug}
          to="/$slug"
          params={{ slug: entry.slug }}
          className="em-row"
          onClick={onPick}
        >
          <span className="em-t">{entry.slug}</span>
          <span className="em-m">{entry.model}</span>
          <span className="em-v num">
            <span className="sr-only">{entry.headline.label}: </span>
            {entry.headline.from !== undefined && (
              <>
                {entry.headline.from}
                <NumArrow length={0.42} />
                <span className="sr-only"> to </span>
              </>
            )}
            {entry.headline.to}
          </span>
        </Link>
      ))}
    </div>
  );
}

function Arrow() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path
        d="M3 7h8M7.5 3.5 11 7l-3.5 3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
