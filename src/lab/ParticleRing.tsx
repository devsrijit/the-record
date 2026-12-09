import { useEffect, useRef } from "react";

import { useReducedMotion } from "@/lib/hooks";

import "./lab.css";
import type { LabState } from "./store";

/** The canvas is wider than the 120 px mark, so the trails can drift outward and fade. */
const SIZE = 220;
const R = 34; // the ring radius of the SVG mark, in CSS px
const DUST = 520;

const SPEEDS = { slow: 0.55, medium: 0.85, fast: 1.3 } as const; // radians per second

type Spark = { a: number; r: number; vr: number; va: number; age: number; life: number; s: number };

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/**
 * The ring as particles: a faint, twinkling dust ring, and comet heads that revolve around it.
 * Each head sheds sparks; a spark stays near the angle where it was shed, drifts a little in or
 * out, and fades, so every head pulls a tapering trail behind it.
 */
export default function ParticleRing({ trails, speed }: Pick<LabState, "trails" | "speed">) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    el.width = SIZE * dpr;
    el.height = SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = SIZE / 2;

    const dust = Array.from({ length: DUST }, () => ({
      a: Math.random() * Math.PI * 2,
      r: R + gauss() * 1.1,
      s: 0.5 + Math.random() * 0.7,
      base: 0.12 + Math.random() * 0.22,
      ph: Math.random() * Math.PI * 2,
      tw: 0.6 + Math.random() * 1.8,
    }));
    const omega = SPEEDS[speed];
    const heads = Array.from({ length: trails }, (_, k) => ({
      a: -Math.PI / 2 + (k * Math.PI * 2) / trails,
      w: omega * (1 + k * 0.17),
    }));
    let sparks: Spark[] = [];
    let carry = 0;

    const step = (dt: number) => {
      for (const h of heads) {
        const before = h.a;
        h.a += h.w * dt;
        // Shed sparks along the arc covered this frame, so fast heads leave no gaps.
        carry += dt * 260;
        const n = Math.floor(carry);
        carry -= n;
        for (let i = 0; i < n; i++) {
          const t = Math.random();
          sparks.push({
            a: before + (h.a - before) * t,
            r: R + gauss() * 0.5,
            vr: gauss() * 2.6,
            va: -h.w * 0.04 * Math.random(),
            age: 0,
            life: 0.9 + Math.random() * 0.9,
            s: 0.7 + Math.random() * 0.9,
          });
        }
      }
      sparks = sparks.filter((p) => (p.age += dt) < p.life);
      for (const p of sparks) {
        p.r += p.vr * dt;
        p.a += p.va * dt;
      }
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = "#fff";
      for (const d of dust) {
        ctx.globalAlpha = d.base * (0.7 + 0.3 * Math.sin(time * d.tw + d.ph));
        ctx.fillRect(
          c + Math.cos(d.a) * d.r - d.s / 2,
          c + Math.sin(d.a) * d.r - d.s / 2,
          d.s,
          d.s,
        );
      }
      for (const p of sparks) {
        const k = 1 - p.age / p.life;
        const s = p.s * (0.45 + 0.55 * k);
        ctx.globalAlpha = 0.85 * k * k;
        ctx.fillRect(c + Math.cos(p.a) * p.r - s / 2, c + Math.sin(p.a) * p.r - s / 2, s, s);
      }
      for (const h of heads) {
        const x = c + Math.cos(h.a) * R;
        const y = c + Math.sin(h.a) * R;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 7);
        g.addColorStop(0, "rgba(255,255,255,0.55)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.fillRect(x - 7, y - 7, 14, 14);
        ctx.fillStyle = "#fff";
        ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    };

    if (reduce) {
      // One still frame with full trails: run the simulation for a moment, then draw once.
      for (let i = 0; i < 120; i++) step(1 / 60);
      draw(0);
      return;
    }

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 20);
      last = now;
      step(dt);
      draw(now / 1000);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = !!e?.isIntersecting;
      if (visible && !was) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!visible) cancelAnimationFrame(raf);
    });
    io.observe(el);
    for (let i = 0; i < 90; i++) step(1 / 60); // start with trails already formed
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [trails, speed, reduce]);

  return (
    <canvas ref={canvas} className="lab-pring" width={SIZE} height={SIZE} aria-hidden="true" />
  );
}
