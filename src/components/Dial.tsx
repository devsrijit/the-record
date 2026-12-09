import { useLayoutEffect, useRef, useState } from "react";

import { formatInt } from "@/lib/format";

type DialProps = {
  value: number;
  /** Jump to the value with no turn, for example when motion is reduced. */
  instant?: boolean;
  className?: string;
};

/**
 * A number whose digits turn like the drums of a mechanical counter.
 * The server renders the plain number; the drums take over after hydration. Screen readers get
 * the formatted value from a hidden span, never the drum faces.
 */
export function Dial({ value, instant = false, className }: DialProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const dial = useRef<DialDrums | null>(null);
  // The children never change after the first render. React 19 writes a single text child
  // straight into textContent, which would wipe the drums; with constant children it never does.
  const [initial] = useState(() => formatInt(value));

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    dial.current ??= new DialDrums(node);
    dial.current.set(value, instant);
  }, [value, instant]);

  return (
    <span ref={ref} className={className}>
      {initial}
    </span>
  );
}

type Slot = { el: HTMLSpanElement; drum: HTMLSpanElement; angle: number };

const STAGGER_MS = 70;

class DialDrums {
  private readonly slots: Slot[] = [];
  private readonly label: HTMLSpanElement;
  private value: number;

  constructor(private readonly root: HTMLElement) {
    this.value = Number(root.textContent?.replace(/\D/g, "") || 0);
    root.textContent = "";
    root.classList.add("dial");
    this.label = document.createElement("span");
    this.label.className = "sr-only";
    root.append(this.label);
    void document.fonts?.ready.then(() => this.measure());
    this.set(this.value, true);
  }

  set(next: number, instantRequested: boolean): void {
    const instant = instantRequested || this.slots.length === 0;
    const digits = String(next);
    const direction = next >= this.value ? 1 : -1;
    const bigChange = Math.abs(next - this.value) >= 10;

    while (this.slots.length < digits.length) this.addSlot();

    // k counts from the right: k = 0 is the last digit.
    this.slots.forEach((slot, k) => {
      const char = digits[digits.length - 1 - k];
      slot.el.dataset["off"] = String(char === undefined);
      if (char === undefined) return;

      const target = Number(char);
      const current = ((slot.angle % 10) + 10) % 10;
      let steps = direction > 0 ? (target - current + 10) % 10 : -((current - target + 10) % 10);
      // On a big change the last digit turns one full extra round.
      if (!instant && k === 0 && bigChange) steps += direction * 10;
      slot.angle += steps;

      slot.drum.style.transitionDuration = instant ? "0s" : "";
      const delay = `${k * STAGGER_MS}ms`;
      slot.drum.style.setProperty("--dl", delay);
      slot.el.style.setProperty("--dl", delay);
      for (const [i, face] of [...slot.drum.children].entries()) {
        (face as HTMLElement).dataset["cur"] = String(i === target);
      }
      if (!instant && steps !== 0) {
        slot.el.dataset["spin"] = "false";
        void slot.el.offsetWidth; // restart the blur animation
        slot.el.dataset["spin"] = "true";
      }
      slot.drum.style.transform = `translateZ(calc(var(--R) * -1)) rotateX(${slot.angle * 36}deg)`;
    });

    this.label.textContent = formatInt(next);
    this.value = next;
  }

  private addSlot(): void {
    const el = document.createElement("span");
    el.className = "sl";
    el.dataset["off"] = "true";
    el.setAttribute("aria-hidden", "true");

    const ghost = document.createElement("span");
    ghost.className = "gh";
    ghost.textContent = "0";

    const drum = document.createElement("span");
    drum.className = "dr";
    for (let i = 0; i < 10; i++) {
      const face = document.createElement("span");
      face.className = "fc";
      face.style.setProperty("--i", String(i));
      face.textContent = String(i);
      drum.append(face);
    }

    el.append(ghost, drum);
    el.addEventListener("animationend", () => {
      el.dataset["spin"] = "false";
    });
    this.root.insertBefore(el, this.root.firstChild);
    this.slots.push({ el, drum, angle: 0 });
    el.style.setProperty("--w", `${ghost.offsetWidth}px`);
  }

  /** Digit widths depend on the web font, so measure again once it has loaded. */
  private measure(): void {
    for (const slot of this.slots) {
      const ghost = slot.el.firstElementChild as HTMLElement;
      slot.el.style.setProperty("--w", `${ghost.offsetWidth}px`);
    }
  }
}
