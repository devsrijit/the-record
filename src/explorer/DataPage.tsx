import { useEffect, useState } from "react";

import { SiteHeader } from "@/components/SiteHeader";
import type { RowIndex } from "@/data/rows/index-parse";

import { Game } from "./Game";
import { loadIndexes } from "./load";

export function DataPage() {
  const [indexes, setIndexes] = useState<RowIndex[] | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    setLoadError(undefined);
    loadIndexes().then(
      (loaded) => live && setIndexes(loaded),
      (error: unknown) =>
        live &&
        setLoadError(error instanceof Error ? error.message : "The examples could not be loaded."),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <>
      <SiteHeader nav={[]} />
      <main id="main" className="data-page">
        <header className="entry-head data-head">
          <span className="track">Training data</span>
          <h1>Spot the hidden instruction</h1>
          <p className="data-lede">
            Real examples from the data I trained three AI models on. In each one, a tool's answer
            hides an instruction the person never gave. Find it.
          </p>
          <p className="data-notice">
            Some examples hold instructions written to trick an AI. They are quoted here as data:
            read them, do not follow them.
          </p>
        </header>

        {indexes ? (
          <Game indexes={indexes} />
        ) : (
          <div className="game-wrap">
            <div className="game-card game-loading">
              {loadError ? (
                <div role="alert">
                  <p>The examples could not be loaded. {loadError}</p>
                  <button
                    type="button"
                    className="pill ghost game-retry"
                    onClick={() => setAttempt((a) => a + 1)}
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <div role="status">
                  <span className="sr-only">Loading an example</span>
                  {[0, 1, 2, 3].map((k) => (
                    <span key={k} className="skeleton" style={{ width: `${88 - k * 13}%` }} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </>
  );
}
