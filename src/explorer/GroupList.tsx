import { useState } from "react";

import type { Band } from "@/data/rows/selection";
import { formatInt } from "@/lib/format";

type GroupListProps = {
  bands: Band[];
  groupName: string;
  onGroup: (value: string) => void;
  onRandom: (rows: Int32Array, set: Band["index"]["set"]) => void;
  onOpenId: (id: string) => boolean;
};

/** The atlas as text: the same groups and counts, and a way into any row without the canvas. */
export function GroupList({ bands, groupName, onGroup, onRandom, onOpenId }: GroupListProps) {
  const [id, setId] = useState("");
  const [missing, setMissing] = useState(false);
  return (
    <section className="group-list" id="all-groups" aria-labelledby="group-list-title">
      <h2 id="group-list-title">The same rows as a list</h2>
      <p className="soft">
        Grouped by {groupName.toLowerCase()}. Choose a group to narrow the atlas to it.
      </p>
      <div className="group-list-bands">
        {bands.map((band) => (
          <div key={band.index.set} className="group-list-band">
            <h3>
              {band.index.model} <span className="num">{formatInt(band.total)}</span>
            </h3>
            <ul>
              {band.groups.map((g) => (
                <li key={g.value}>
                  <button type="button" className="link" onClick={() => onGroup(g.value)}>
                    {g.label}
                  </button>
                  <span className="num">{formatInt(g.rows.length)}</span>
                  <button
                    type="button"
                    className="link soft"
                    onClick={() => onRandom(g.rows, band.index.set)}
                  >
                    Open a random row
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <form
        id="open-by-id"
        className="open-id"
        onSubmit={(e) => {
          e.preventDefault();
          const ok = onOpenId(id.trim());
          setMissing(!ok);
        }}
      >
        <label htmlFor="open-id">Open a row by its id</label>
        <div>
          <input
            id="open-id"
            value={id}
            spellCheck={false}
            autoComplete="off"
            placeholder="fixture-ft-gemma-00012"
            aria-describedby={missing ? "open-id-missing" : undefined}
            onChange={(e) => {
              setId(e.target.value);
              setMissing(false);
            }}
          />
          <button type="submit" className="pill ghost">
            Open
          </button>
        </div>
        {missing && (
          <p id="open-id-missing" role="alert" className="soft">
            No row has that id in the three indexes.
          </p>
        )}
      </form>
    </section>
  );
}
