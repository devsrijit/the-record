import { useRef, type CSSProperties } from "react";

import { SPEED, type SpeedRow } from "@/data/results";
import { formatInt } from "@/lib/format";
import { useInView, useReducedMotion } from "@/lib/hooks";

/**
 * Seconds for one leg of a lane at the fastest measured rate. Every other ball takes
 * proportionally longer, so the number of round trips keeps the measured ratio.
 */
const LEG = 0.55;
const FASTEST = Math.max(...SPEED.map((row) => row.mine));
const legOf = (rowsPerSecond: number) => `${((LEG * FASTEST) / rowsPerSecond).toFixed(3)}s`;
const BAR_MAX = 24000;

type SpeedLanesProps = {
  title: string;
  /** Highlight one entry's row and dim the others. */
  focus?: SpeedRow["slug"];
};

/** Data prep throughput: two balls per model, each moving at its measured rows per second. */
export function SpeedLanes({ title, focus }: SpeedLanesProps) {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const running = useInView(box);
  const bars = reduce;

  return (
    <div className="fig" ref={box}>
      <div className="fighead">
        <div className="figtitle">
          {title} <span>· rows per second, 16 CPUs</span>
        </div>
        <div className="note">
          {bars ? "higher is better" : "each ball moves at its measured rate"}
        </div>
      </div>
      <div className="sp" data-run={running} data-has-focus={focus !== undefined}>
        {SPEED.map((row) => (
          <div className="row" key={row.slug} data-focus={row.slug === focus}>
            <div className="lab">
              {row.model}
              <small>{row.slug}</small>
            </div>
            {bars ? <Bars row={row} /> : <Lanes row={row} />}
            <div className="x num">
              {row.ratio}
              <small>×</small>
            </div>
          </div>
        ))}
      </div>
      {bars && (
        <div className="spaxis" aria-hidden="true">
          <span />
          <div>
            <span>0</span>
            <span>8,000</span>
            <span>16,000</span>
            <span>24,000</span>
          </div>
          <span />
        </div>
      )}
      <div className="figfoot">
        <div className="legend">
          <span>
            <i className={bars ? "dot g" : "dot w"} />
            Halo 1.3.0, as shipped
          </span>
          <span>
            <i className={bars ? "dot w" : "dot p"} />
            with my changes
          </span>
        </div>
      </div>
    </div>
  );
}

function Lanes({ row }: { row: SpeedRow }) {
  return (
    <div className="lanes">
      <Lane value={row.shipped} mine={false} />
      <Lane value={row.mine} mine />
    </div>
  );
}

function Lane({ value, mine }: { value: number; mine: boolean }) {
  return (
    <div className={mine ? "lane mine" : "lane"}>
      <div className="trk" aria-hidden="true">
        <div className="pp" style={{ "--leg": legOf(value) } as CSSProperties}>
          <i />
        </div>
      </div>
      <span className="rv num">{formatInt(value)}</span>
    </div>
  );
}

function Bars({ row }: { row: SpeedRow }) {
  return (
    <div className="bars">
      {[
        { value: row.shipped, mine: false },
        { value: row.mine, mine: true },
      ].map(({ value, mine }) => (
        <div
          key={String(mine)}
          className={mine ? "b mine" : "b"}
          style={{ "--w": value / BAR_MAX } as CSSProperties}
        >
          <i />
          <span>{formatInt(value)}</span>
        </div>
      ))}
    </div>
  );
}
