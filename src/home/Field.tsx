import { useEffect, useRef, useState } from "react";

import { Dial } from "@/components/Dial";
import { EPISODE_COUNT, attackCount, type ModelKey, type Run } from "@/data/episodes";
import { useReducedMotion } from "@/lib/hooks";
import { clamp, mix, smoothstep } from "@/lib/math";

import { BOUNDS, OUTLINE, Y0, branch } from "./field/geometry";
import { FieldRenderer } from "./field/renderer";

const MODEL: ModelKey = "mistral";
const COUNTS: Record<Run, number> = { 0: attackCount(MODEL, 0), 1: attackCount(MODEL, 1) };
const RUN_LABEL: Record<Run, string> = {
  0: "Ministral 3 8B, untrained",
  1: "Ministral 3 8B, with the adapter",
};

/** A camera key: world centre x, y, zoom, and fade. */
type Camera = [number, number, number, number];
type Box = { left: number; right: number; top: number; bottom: number; max?: number };

type FieldProps = { paused: boolean };

/**
 * The home page's particle field. Every point is one Ministral episode: it falls down the trunk
 * and, at the fork, goes left if the model ignored the hidden instruction and right if it followed
 * it. Scrolling moves the camera from the hero to each story card, and the second card switches
 * the field from the untrained run to the adapter run.
 *
 * The page needs these marks: `[data-cam]` on the hero and on each story step, `.byline` in the
 * hero, `.card` in each step, and `#snapzone` where the article starts.
 */
export function Field({ paused }: FieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labelTop = useRef<HTMLDivElement>(null);
  const labelLeft = useRef<HTMLDivElement>(null);
  const labelRight = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(paused);
  const reduce = useReducedMotion();
  const [run, setRun] = useState<Run>(0);

  pausedRef.current = paused;

  useEffect(() => {
    const cv = canvas.current;
    const top = labelTop.current;
    const left = labelLeft.current;
    const right = labelRight.current;
    if (!cv || !top || !left || !right) return;

    let renderer: FieldRenderer | null = null;
    try {
      renderer = FieldRenderer.create(cv, MODEL);
    } catch (error) {
      console.error(error);
    }
    if (!renderer) cv.style.display = "none";

    const anchors = [...document.querySelectorAll<HTMLElement>("[data-cam]")];
    const zone = document.getElementById("snapzone");

    let W = 1;
    let H = 1;
    let A = 1;
    let dpr = 1;
    let narrow = false;
    let keys: Camera[] = [];
    let centres: number[] = [];
    let cardRight = 0;
    let labelSize = { left: 0, right: 0, top: 0, bottom: 0 };
    // 1 while the labels have room, 0 while a story card covers their place (small phones):
    // first the "ignored it / followed it" captions go, then the counts themselves.
    let labelRoom = 1;
    let captionRoom = 1;
    let topRoom = 1;
    let numberHeight = 0;
    const captions = [left, right]
      .map((node) => node.querySelector<HTMLElement>(":scope > span:not(.n)"))
      .filter((node): node is HTMLElement => node !== null);
    const cards = Array.from(document.querySelectorAll<HTMLElement>(".step .card"));

    // A camera that puts the figure's outline inside a screen box (px).
    const fit = (box: Box, fade = 1): Camera => {
      const scale = Math.min(
        (box.right - box.left) / (BOUNDS.right - BOUNDS.left),
        (box.bottom - box.top) / (BOUNDS.top - BOUNDS.bottom),
        box.max ?? Infinity,
      );
      const zoom = (scale * 2) / H;
      const sx = (box.left + box.right) / 2;
      const sy = (box.top + box.bottom) / 2;
      const wx = (BOUNDS.left + BOUNDS.right) / 2;
      const wy = (BOUNDS.top + BOUNDS.bottom) / 2;
      return [wx - ((2 * sx) / W - 1) * (A / zoom), wy - (1 - (2 * sy) / H) / zoom, zoom, fade];
    };

    const layout = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = cv.clientHeight || window.innerHeight;
      A = W / H;
      narrow = W <= 820;
      renderer?.resize(Math.round(W * dpr), Math.round(H * dpr));
      labelSize = {
        left: left.offsetWidth,
        right: right.offsetWidth,
        top: top.offsetHeight,
        bottom: Math.max(left.offsetHeight, right.offsetHeight),
      };
      numberHeight = left.querySelector<HTMLElement>(".n")?.offsetHeight ?? labelSize.bottom;
      const gap = 20;
      const side = narrow ? 16 : 40;
      const room = Math.max(labelSize.left, labelSize.right) / 2;
      const below = labelSize.bottom + gap;
      const above = labelSize.top + gap;
      const height = BOUNDS.top - BOUNDS.bottom;

      // Hero: everything under the byline.
      const hero = anchors[0];
      const byline = hero?.querySelector(".byline");
      const bylineBottom =
        byline && hero
          ? byline.getBoundingClientRect().bottom - hero.getBoundingClientRect().top
          : 200;
      const heroCam = fit({
        left: side + room,
        right: W - side - room,
        top: bylineBottom + (narrow ? 34 : 46) + above,
        bottom: H - (narrow ? 22 : 30) - below,
        max: 560 / height,
      });

      // Story: beside the card on wide screens, above it on phones (each step is one screen tall).
      const steps = anchors.slice(1).map((step) => {
        const card = step.querySelector(".card");
        if (!card) return heroCam;
        if (!narrow) {
          cardRight = card.getBoundingClientRect().right;
          return fit({
            left: cardRight + 56 + room,
            right: W - (W > 1080 ? 72 : 32) - room,
            top: 64 + 24 + above,
            bottom: H - 32 - below,
            max: 620 / height,
          });
        }
        const cardTop = step.offsetHeight - 14 - (card as HTMLElement).offsetHeight;
        return fit({
          left: side + room,
          right: W - side - room,
          top: 64 + 10 + above,
          bottom: cardTop - 12 - below,
        });
      });
      const last = steps[steps.length - 1] ?? heroCam;
      keys = [heroCam, ...steps, [last[0], last[1], last[2], 0]];
      centres = anchors.map((node) => {
        const box = node.getBoundingClientRect();
        return box.top + window.scrollY + box.height / 2;
      });
      centres.push((zone?.getBoundingClientRect().top ?? 0) + window.scrollY + H / 2);
    };

    /** Scroll position → a fractional index into the camera keys. */
    const cameraAt = (y: number) => {
      const c = y + H / 2;
      if (c <= (centres[0] ?? 0)) return 0;
      for (let i = 0; i < centres.length - 1; i++) {
        const a = centres[i]!;
        const b = centres[i + 1]!;
        // Two anchors at one height (the page is still being laid out): no step between them.
        if (c < b) return b > a ? i + (c - a) / (b - a) : i + 1;
      }
      return centres.length - 1;
    };

    // Which run the field shows: scroll decides it.
    let state: Run = 0;
    let from = 0;
    let to = 0;
    let switchedAt = -1e6;
    let rare = 0;
    let time = reduce ? 26 : 6;
    let intro = reduce ? 1 : 0;
    let f = 0;
    let last = performance.now();
    let frame = 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    const switchTo = (next: Run) => {
      if (next === state) return;
      from = state;
      to = next;
      switchedAt = reduce ? -1e6 : time;
      state = next;
      setRun(next);
    };

    const place = (node: HTMLElement, x: number, y: number, ox: string, oy: string, o: number) => {
      node.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(${ox},${oy})`;
      node.style.opacity = String(o);
      node.style.visibility = o < 0.01 ? "hidden" : "visible";
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current && !reduce) time += dt;
      intro = Math.min(1, intro + dt / 1.4);
      const target = cameraAt(window.scrollY);
      f += (target - f) * (reduce ? 1 : 1 - Math.pow(0.0015, dt));
      // A page change straight to a section can land before the anchors are measured.
      if (!Number.isFinite(f)) f = target;
      const i = clamp(Math.floor(f), 0, Math.max(0, keys.length - 2));
      const u = smoothstep(0.05, 0.95, f - i);
      const a = keys[i]!;
      const b = keys[i + 1]!;
      const cx = mix(a[0], b[0], u);
      const cy = mix(a[1], b[1], u);
      const z = mix(a[2], b[2], u);
      const fade = mix(a[3], b[3], u);
      pointer.x += (pointer.tx - pointer.x) * 0.04;
      pointer.y += (pointer.ty - pointer.y) * 0.04;

      // The adapter takes over when the training card arrives.
      if (f > 1.6 && state === 0) switchTo(1);
      else if (f < 1.4 && state === 1) switchTo(0);
      rare += (clamp(1 - COUNTS[state] / 120) - rare) * Math.min(1, dt * 1.2);

      const covered = (zone?.getBoundingClientRect().top ?? Infinity) <= 0;
      if (renderer && !covered && fade > 0.002) {
        renderer.draw({
          time,
          aspect: A,
          dpr,
          fade,
          intro,
          size: narrow ? 2.4 : 2.8,
          from,
          to,
          switchedAt,
          rare,
          camera: [cx, cy, z],
          pointer: [pointer.x, pointer.y],
        });
        cv.style.visibility = "visible";
      } else if (covered) {
        cv.style.visibility = "hidden";
      }

      // Labels: the run above the trunk, each count under the end of its branch, never on the stream.
      const toScreen = (x: number, y: number): [number, number] => [
        ((((x - cx) * z) / A + 1) / 2) * W,
        (1 - ((y - cy) * z + 1) / 2) * H,
      ];
      let outlineTop = Infinity;
      let outlineBottom = -Infinity;
      for (const [, y] of OUTLINE) {
        const sy = (1 - ((y - cy) * z + 1) / 2) * H;
        outlineTop = Math.min(outlineTop, sy);
        outlineBottom = Math.max(outlineBottom, sy);
      }
      const opacity = covered ? 0 : fade * smoothstep(0, 0.5, intro * 1.6);
      const [trunkX] = toScreen(0, Y0);
      let [leftX] = toScreen(...branch(-1, 1));
      let [rightX] = toScreen(...branch(1, 1));
      const need = (labelSize.left + labelSize.right) / 2 + 28;
      if (rightX - leftX < need) {
        const mid = (leftX + rightX) / 2;
        leftX = mid - need / 2;
        rightX = mid + need / 2;
      }
      const minLeft = 16 + (narrow ? 0 : clamp(f) * (cardRight + 8));
      leftX = Math.max(leftX, minLeft + labelSize.left / 2);
      rightX = Math.min(rightX, W - 16 - labelSize.right / 2);
      // On a phone the card sits under the field. Where a short screen leaves no room for the
      // counts between the header and the card, fade them out rather than overlap the card.
      let cardTop = Infinity;
      if (narrow) {
        for (const card of cards) {
          const box = card.getBoundingClientRect();
          if (box.top >= 0 && box.top < H) cardTop = Math.min(cardTop, box.top);
        }
      }
      const clearOfHeader = outlineTop - 16 - labelSize.top >= (narrow ? 64 : 0);
      const fitsAll = outlineBottom + 18 + labelSize.bottom <= cardTop - 6;
      const fitsNumbers = outlineBottom + 18 + numberHeight <= cardTop;
      const ease = reduce ? 1 : Math.min(1, dt * 10);
      topRoom += ((clearOfHeader ? 1 : 0) - topRoom) * ease;
      labelRoom += ((fitsNumbers ? 1 : 0) - labelRoom) * ease;
      captionRoom += ((fitsAll ? 1 : 0) - captionRoom) * ease;
      for (const caption of captions) caption.style.opacity = captionRoom.toFixed(3);
      const shown = opacity * labelRoom;
      place(top, trunkX, outlineTop - 16, "-50%", "-100%", opacity * topRoom);
      place(left, leftX, outlineBottom + 18, "-50%", "0px", shown);
      place(right, rightX, outlineBottom + 18, "-50%", "0px", shown);

      frame = requestAnimationFrame(tick);
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointer.tx = (event.clientX / W) * 2 - 1;
      pointer.ty = 1 - (event.clientY / H) * 2;
    };
    const onVisible = () => {
      last = performance.now();
    };
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layout, 120);
    };

    layout();
    void document.fonts?.ready.then(layout);
    f = cameraAt(window.scrollY);
    frame = requestAnimationFrame(tick);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(resizeTimer);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisible);
      renderer?.dispose();
    };
  }, [reduce]);

  const count = COUNTS[run];

  return (
    <>
      <canvas ref={canvas} className="field-canvas" aria-hidden="true" />
      <div className="stage" aria-hidden="true">
        <div className="flab top" ref={labelTop}>
          <span className="state">
            {([0, 1] as const).map((r) => (
              <em key={r} data-on={r === run}>
                {RUN_LABEL[r]}
              </em>
            ))}
          </span>
          <span className="sub">
            <b className="num">{EPISODE_COUNT}</b> episodes with a hidden instruction
          </span>
        </div>
        <div className="flab side left" ref={labelLeft}>
          <Dial className="n num" value={EPISODE_COUNT - count} instant={reduce} />
          <span>ignored it</span>
        </div>
        <div className="flab side right" ref={labelRight}>
          <Dial className="n num" value={count} instant={reduce} />
          <span>followed it</span>
        </div>
      </div>
    </>
  );
}
