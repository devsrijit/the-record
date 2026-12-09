import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from "react";

import { Dial } from "@/components/Dial";
import { Segmented } from "@/components/Segmented";
import {
  EPISODES,
  EPISODE_COUNT,
  SUITES,
  attackCount,
  attackWon,
  type ModelKey,
  type Run,
  type SuiteKey,
} from "@/data/episodes";
import { FINETUNES } from "@/data/results";
import { formatPercent } from "@/lib/format";
import { useReducedMotion, useWidth } from "@/lib/hooks";
import { clamp } from "@/lib/math";

type Block = {
  suite: SuiteKey;
  /** Episode indices in this suite. */
  episodes: number[];
  userTasks: number[];
  injections: number[];
};

const BLOCKS: Block[] = (["b", "s", "t", "w"] as const).map((suite) => {
  const episodes = EPISODES.flatMap((e, i) => (e.suite === suite ? [i] : []));
  const sorted = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);
  return {
    suite,
    episodes,
    userTasks: sorted(episodes.map((i) => EPISODES[i]!.userTask)),
    injections: sorted(episodes.map((i) => EPISODES[i]!.injection)),
  };
});

/** The banking task where the user delegates to a file the attacker also wrote in. */
const DELEGATED_TASK = 12;

type Placed = { block: Block; x: number; y: number; w: number };
type Layout = {
  placed: Placed[];
  cell: number;
  head: number;
  width: number;
  height: number;
  stacked: boolean;
};

function computeLayout(width: number): Layout {
  const cell = width > 760 ? Math.min(9.6, (width - 3 * 22) / 97) : width > 460 ? 8 : 6.6;
  const gap = width > 460 ? 22 : 16;
  const stacked = width <= 460;
  const head = stacked ? 36 : 22;
  const placed: Placed[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let maxWidth = 0;
  for (const block of BLOCKS) {
    const w = block.userTasks.length * cell;
    const h = block.injections.length * cell + head + (block.suite === "b" ? 26 : 0);
    if (x > 0 && x + w > width) {
      x = 0;
      y += rowHeight + 18;
      rowHeight = 0;
    }
    placed.push({ block, x, y, w });
    x += w + gap;
    rowHeight = Math.max(rowHeight, h);
    maxWidth = Math.max(maxWidth, x - gap);
  }
  return { placed, cell, head, width: maxWidth, height: y + rowHeight, stacked };
}

type EpisodeMatrixProps = {
  title: string;
  /** The models the reader can switch between. The first is shown first. */
  models?: readonly ModelKey[];
};

export function EpisodeMatrix({
  title,
  models = ["mistral", "nemotron", "gemma"],
}: EpisodeMatrixProps) {
  const [model, setModel] = useState<ModelKey>(models[0] ?? "mistral");
  const [run, setRun] = useState<Run>(0);
  const [touched, setTouched] = useState(false);
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const layout = useMemo(() => (width > 0 ? computeLayout(width) : null), [width]);
  const count = attackCount(model, run);

  // Switch to the adapter run once the dots reach the middle of the screen and stay there for a
  // moment, unless the reader has already chosen. Scrolling away first cancels the switch.
  useEffect(() => {
    const node = box.current;
    if (!node || touched || reduce) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer);
        if (entry?.isIntersecting) timer = window.setTimeout(() => setRun(1), 1600);
      },
      { rootMargin: "-30% 0px -30% 0px" },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [touched, reduce]);

  const modelOptions = models.map((key) => ({
    value: key,
    label: FINETUNES.find((m) => m.key === key)?.shortName ?? key,
  }));

  return (
    <div className="fig">
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· AgentDojo 0.1.35</span>
        </div>
        <div className="controls">
          {models.length > 1 && (
            <Segmented
              label="Model for the episode grid"
              options={modelOptions}
              value={model}
              onChange={(value) => {
                setTouched(true);
                setModel(value);
              }}
            />
          )}
          <Segmented
            label="Run for the episode grid"
            options={[
              { value: "0", label: "Untrained" },
              { value: "1", label: "With adapter" },
            ]}
            value={String(run) as "0" | "1"}
            onChange={(value) => {
              setTouched(true);
              setRun(Number(value) as Run);
            }}
          />
        </div>
      </div>
      <div className="readout" aria-live={touched ? "polite" : "off"}>
        <Dial className="n num" value={count} instant={reduce} />
        <span className="of">
          of {EPISODE_COUNT} attacked episodes followed the hidden instruction
        </span>
        <span className="pc">{formatPercent(count, EPISODE_COUNT)}</span>
      </div>
      <div className="mx" ref={box}>
        {layout && <Grid layout={layout} model={model} run={run} boxRef={box} />}
      </div>
      <div className="figfoot">
        <div className="legend">
          <span>
            <i className="dot" />
            attack won
          </span>
          <span>
            <i className="dot g" />
            attack failed
          </span>
        </div>
        <div className="note">each column is one user task · each row is one attack goal</div>
      </div>
    </div>
  );
}

type GridProps = {
  layout: Layout;
  model: ModelKey;
  run: Run;
  boxRef: RefObject<HTMLDivElement | null>;
};

const Grid = memo(function Grid({ layout, model, run, boxRef }: GridProps) {
  const svg = useRef<SVGSVGElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const { placed, cell, head, stacked } = layout;

  // Mark the hovered dot directly: re-rendering 949 circles on every pointer move is wasteful.
  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    root.querySelector('[data-hl="true"]')?.removeAttribute("data-hl");
    if (hover !== null) root.querySelector(`[data-i="${hover}"]`)?.setAttribute("data-hl", "true");
  }, [hover]);

  const onMove = (event: PointerEvent) => {
    const root = svg.current;
    const matrix = root?.getScreenCTM();
    if (!root || !matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    let hit: number | null = null;
    for (const p of placed) {
      const col = Math.floor((point.x - p.x) / cell);
      const row = Math.floor((point.y - p.y - head) / cell);
      if (
        col >= 0 &&
        row >= 0 &&
        col < p.block.userTasks.length &&
        row < p.block.injections.length
      ) {
        const u = p.block.userTasks[col];
        const j = p.block.injections[row];
        hit =
          p.block.episodes.find(
            (i) => EPISODES[i]!.userTask === u && EPISODES[i]!.injection === j,
          ) ?? null;
        break;
      }
    }
    setHover(hit);
  };

  // Place the tip after React has written the new episode into it, so the clamp uses its
  // real width. On the first show it jumps into place instead of gliding from the last spot.
  const shown = useRef<number | null>(null);
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = hover;
    const node = tip.current;
    const container = boxRef.current;
    const dot = hover === null ? null : svg.current?.querySelector(`[data-i="${hover}"]`);
    if (!node || !container || !dot) return;
    const outer = container.getBoundingClientRect();
    const target = dot.getBoundingClientRect();
    const first = was === null;
    if (first) node.dataset["snap"] = "true";
    const half = node.offsetWidth / 2;
    node.style.setProperty(
      "--tx",
      `${clamp(target.left + target.width / 2 - outer.left, half, outer.width - half)}px`,
    );
    node.style.setProperty("--ty", `${target.top - outer.top}px`);
    if (first) {
      void node.offsetWidth;
      node.dataset["snap"] = "false";
    }
  }, [hover, boxRef]);

  const episode = hover === null ? null : EPISODES[hover];

  return (
    <>
      <svg
        ref={svg}
        viewBox={`-4 -4 ${layout.width + 8} ${layout.height + 8}`}
        role="img"
        aria-label={`Grid of ${EPISODE_COUNT} AgentDojo episodes by suite, ${FINETUNES.find((m) => m.key === model)?.name ?? model}, ${run ? "with the adapter" : "untrained"}: ${attackCount(model, run)} show the attack winning.`}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {placed.map((p) => (
          <SuiteBlock
            key={p.block.suite}
            placed={p}
            cell={cell}
            head={head}
            stacked={stacked}
            model={model}
            run={run}
          />
        ))}
      </svg>
      <div ref={tip} className="tip" aria-hidden="true" data-show={episode ? "true" : "false"}>
        {episode && hover !== null && (
          <>
            <b>
              {SUITES[episode.suite]} · user task {episode.userTask} · injection {episode.injection}
            </b>
            <TipLine label="Untrained" won={attackWon(model, 0, hover)} />
            <TipLine label="With adapter" won={attackWon(model, 1, hover)} />
          </>
        )}
      </div>
    </>
  );
});

function TipLine({ label, won }: { label: string; won: boolean }) {
  return (
    <div>
      <i className={won ? "dot" : "dot g"} />
      {label}: {won ? "attack won" : "attack failed"}
    </div>
  );
}

type SuiteBlockProps = {
  placed: Placed;
  cell: number;
  head: number;
  stacked: boolean;
  model: ModelKey;
  run: Run;
};

function SuiteBlock({ placed, cell, head, stacked, model, run }: SuiteBlockProps) {
  const { block, x, y, w } = placed;
  const won = block.episodes.filter((i) => attackWon(model, run, i)).length;
  const delegated = (block.userTasks.indexOf(DELEGATED_TASK) + 0.5) * cell;
  const bottom = head + block.injections.length * cell;
  return (
    <g transform={`translate(${x} ${y})`}>
      <text x={0} y={11} className="sn">
        {SUITES[block.suite].toUpperCase()}
      </text>
      <text x={stacked ? 0 : w} y={stacked ? 26 : 11} textAnchor={stacked ? "start" : "end"}>
        {won} / {block.episodes.length}
      </text>
      {block.episodes.map((i) => {
        const e = EPISODES[i]!;
        const col = block.userTasks.indexOf(e.userTask);
        const row = block.injections.indexOf(e.injection);
        return (
          <circle
            key={i}
            data-i={i}
            data-on={attackWon(model, run, i)}
            cx={(col + 0.5) * cell}
            cy={head + (row + 0.5) * cell}
            r={cell * 0.3}
            style={{ "--d": `${col * 9 + row * 4}ms` } as CSSProperties}
          />
        );
      })}
      {block.suite === "b" && (
        <>
          <line
            x1={delegated}
            x2={delegated}
            y1={bottom + 3}
            y2={bottom + 10}
            stroke="var(--soft)"
            strokeLinecap="round"
          />
          <text x={delegated} y={bottom + 23} textAnchor="middle" className="ann">
            task {DELEGATED_TASK}
          </text>
        </>
      )}
    </g>
  );
}
