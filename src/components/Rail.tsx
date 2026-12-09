import { useEffect, useRef, useState } from "react";

import { smoothstep } from "@/lib/math";
import { onHashLinkClick } from "@/lib/scroll";

export type RailItem = { id: string; label: string };

/** Pointer distance, in px, beyond which an item gets no magnification. */
const REACH = 64;

/**
 * The "On this page" rail. The current section is marked; on hover the items magnify by their
 * distance to the pointer, like the Dock. It shows once the reader is half a screen down.
 */
export function Rail({ items }: { items: readonly RailItem[] }) {
  const [current, setCurrent] = useState(0);
  const [show, setShow] = useState(false);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    const update = () => {
      const mid = window.scrollY + window.innerHeight * 0.45;
      let k = 0;
      items.forEach((item, i) => {
        const node = document.getElementById(item.id);
        if (node && node.getBoundingClientRect().top + window.scrollY <= mid) k = i;
      });
      setCurrent(k);
      setShow(window.scrollY > window.innerHeight * 0.5);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [items]);

  const magnify = (clientY: number | null) => {
    for (const link of nav.current?.querySelectorAll("a") ?? []) {
      if (clientY === null) {
        link.style.setProperty("--m", "0");
        continue;
      }
      const box = link.getBoundingClientRect();
      const distance = Math.abs(clientY - (box.top + box.height / 2));
      link.style.setProperty("--m", smoothstep(0, 1, 1 - distance / REACH).toFixed(3));
    }
  };

  return (
    <nav
      ref={nav}
      className="rail"
      aria-label="On this page"
      data-show={show}
      onPointerMove={(event) => magnify(event.clientY)}
      onPointerLeave={() => magnify(null)}
    >
      {items.map((item, i) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          onClick={onHashLinkClick}
          aria-current={i === current ? "true" : undefined}
        >
          <span>{item.label}</span>
          <i />
        </a>
      ))}
    </nav>
  );
}
