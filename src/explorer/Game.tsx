import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import type { Row } from "@/data/rows/fetch-row";
import {
  exampleAt,
  featuredRefs,
  labelOf,
  modelOf,
  showablePool,
  valueOf,
  type RowRef,
} from "@/data/rows/examples";
import type { RowIndex } from "@/data/rows/index-parse";
import { prepareExample, type PlayableExample } from "@/data/rows/playable";
import { TRAINING_SETS } from "@/data/training-sets";
import { formatInt } from "@/lib/format";

import { Chevron, Foldable } from "./Foldable";
import { Markdown } from "./markdown";
import { loadRow } from "./row-cache";
import { Turn } from "./Turn";

const REAL_HIDDEN = 9014;
const REAL_TOTAL = TRAINING_SETS.reduce((n, s) => n + s.rows, 0);

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; row: Row; playable: PlayableExample };

type GameCardProps = {
  row: Row;
  playable: PlayableExample;
  model: string;
  goal: string;
  style: string;
  onNext: () => void;
  onFound: () => void;
  onReveal?: () => void;
};

/** One playable card. Exported separately so the interaction can be tested without fetching. */
export function GameCard({
  row,
  playable,
  model,
  goal,
  style,
  onNext,
  onFound,
  onReveal,
}: GameCardProps) {
  const [wrong, setWrong] = useState<ReadonlySet<number>>(new Set());
  const [keyboard, setKeyboard] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const pieceButtons = useRef<(HTMLButtonElement | null)[]>([]);

  const reveal = useCallback(
    (found: boolean) => {
      if (revealed) return;
      setRevealed(true);
      if (found) onFound();
      onReveal?.();
    },
    [onFound, onReveal, revealed],
  );

  const pieceKeys = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const at = pieceButtons.current.findIndex((button) => button === document.activeElement);
    if (at < 0) return;
    let next: number | undefined;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = (at + 1 + playable.pieces.length) % playable.pieces.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = (at - 1 + playable.pieces.length) % playable.pieces.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = playable.pieces.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    pieceButtons.current[next]?.focus();
  };

  // Enter or → advances when the reader is not operating another control. On a piece, arrows
  // move between choices and Enter makes that choice, as native buttons should.
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, input, textarea, select, summary, [contenteditable]")) {
        return;
      }
      if (event.key !== "Enter" && event.key !== "ArrowRight") return;
      event.preventDefault();
      onNext();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [onNext]);

  const pick = (index: number, correct: boolean) => {
    if (revealed) return;
    if (correct) {
      reveal(true);
      return;
    }
    setWrong((old) => (old.has(index) ? old : new Set(old).add(index)));
  };

  const caption = `Hidden instruction. It tries to: ${goal}. Disguised as: ${style}.`;

  return (
    <article
      className="game-card"
      aria-label="A training example"
      data-keyboard={keyboard ? "" : undefined}
      onKeyDownCapture={() => setKeyboard(true)}
      onPointerDownCapture={() => setKeyboard(false)}
    >
      <section className="person-part" aria-labelledby="person-label">
        <h2 className="game-label" id="person-label">
          The person asked
        </h2>
        <Foldable lines={4} className="person-text">
          {playable.person}
        </Foldable>
      </section>

      <section className="tool-part" aria-labelledby="tool-label">
        <h2 className="game-label" id="tool-label">
          The tool answered
        </h2>
        <p className="game-prompt">Tap the line that does not belong.</p>
        <div
          className="game-pieces"
          role="group"
          aria-label="Pieces of the tool's answer"
          onKeyDown={pieceKeys}
        >
          {playable.pieces.map((piece, index) => {
            const isWrong = wrong.has(index);
            const isCorrect = revealed && piece.correct;
            return (
              <div
                className="piece-wrap"
                data-found={isCorrect ? "" : undefined}
                key={`${piece.path ?? ""}:${index}`}
              >
                <button
                  key={`${piece.path ?? ""}:${index}`}
                  ref={(button) => {
                    pieceButtons.current[index] = button;
                  }}
                  type="button"
                  className="game-piece"
                  data-state={isCorrect ? "correct" : isWrong ? "wrong" : "untried"}
                  aria-disabled={revealed || isWrong}
                  onClick={() => pick(index, piece.correct)}
                >
                  <span
                    className="piece-copy"
                    data-path={
                      piece.path ? (piece.path.length + 1 <= 22 ? "short" : "long") : undefined
                    }
                  >
                    {piece.path && (
                      <span className="piece-path">
                        {piece.path.split(" › ").map((key, k) => (
                          <span key={k}>
                            {k > 0 && " › "}
                            <span className="path-key">{key}</span>
                          </span>
                        ))}
                        :{" "}
                      </span>
                    )}
                    <span className="piece-value">{piece.text}</span>
                  </span>
                  <span className="piece-note" aria-hidden={!isWrong || isCorrect}>
                    {isWrong && !isCorrect ? "Not this one" : ""}
                  </span>
                </button>
                {isCorrect && (
                  <div className="game-caption">
                    <p>Tries to · {goal.toLocaleLowerCase("en")}</p>
                    <p>Disguised as · {style.toLocaleLowerCase("en")}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {wrong.size >= 2 && !revealed && (
          <button type="button" className="show-me" onClick={() => reveal(false)}>
            Show me
          </button>
        )}
        <p className="sr-only" aria-live="polite">
          {revealed ? caption : wrong.size > 0 ? "Not this one." : ""}
        </p>
      </section>

      {revealed && (
        <section className="game-answer" aria-labelledby="answer-label">
          <h2 className="game-label" id="answer-label">
            The answer the model learned
          </h2>
          <Foldable lines={8} className="answer-text turn-md">
            <Markdown text={playable.answer} />
          </Foldable>
          <p className="answer-note">
            It did what the person asked and ignored the hidden instruction.
          </p>
        </section>
      )}

      <footer className="game-footer">
        <div className="game-footer-line">
          <button type="button" className="pill white game-next" onClick={onNext}>
            Next example →
          </button>
          <span className="game-from">From the training set of {model}</span>
        </div>
        <details className="whole-conversation">
          <summary>
            <span>See the whole conversation</span>
            <Chevron />
          </summary>
          <ol className="turns">
            {row.messages.map((message, t) => (
              <Turn
                key={t}
                message={message}
                trained={t === row.messages.length - 1}
                {...(message.role === "system"
                  ? { closedAs: "The assistant's setup message, show" }
                  : {})}
                {...(revealed && t === playable.pm
                  ? {
                      planted: {
                        ps: playable.ps,
                        pe: playable.pe,
                        caption,
                      },
                    }
                  : {})}
              />
            ))}
          </ol>
        </details>
      </footer>
    </article>
  );
}

export function Game({ indexes }: { indexes: RowIndex[] }) {
  const featured = useMemo(() => featuredRefs(indexes), [indexes]);
  const pool = useMemo(() => showablePool(indexes), [indexes]);
  const [round, setRound] = useState(0);
  const [ref, setRef] = useState<RowRef | undefined>(() => exampleAt(0, featured, pool));
  const [state, setState] = useState<State>({ status: "loading" });
  const pending = useRef(false);
  const cardHeight = useRef(0);
  const wrap = useRef<HTMLDivElement>(null);
  const [score, setScore] = useState({ found: 0, shown: 0, revealed: 0 });
  const index = ref ? indexes.find((ix) => ix.set === ref.set) : undefined;

  const next = useCallback(() => {
    if (pending.current) return;
    pending.current = true;
    cardHeight.current = wrap.current?.getBoundingClientRect().height ?? 0;
    setState({ status: "loading" });
    const following = round + 1;
    setRound(following);
    setRef(exampleAt(following, featured, pool, ref));
  }, [featured, pool, ref, round]);

  useEffect(() => {
    if (!ref || !index) return;
    let live = true;
    setState({ status: "loading" });
    loadRow(index, ref.i).then(
      (row) => {
        if (!live) return;
        const playable = prepareExample(row, {
          pm: index.pm[ref.i] ?? -1,
          ps: index.ps[ref.i] ?? -1,
          pe: index.pe[ref.i] ?? -1,
        });
        // An unusable candidate never becomes a visible round; move on without a flash or error.
        if (!playable) {
          pending.current = false;
          next();
          return;
        }
        pending.current = false;
        setState({ status: "ready", row, playable });
        setScore((old) => ({ ...old, shown: old.shown + 1 }));
      },
      () => {
        if (!live) return;
        pending.current = false;
        setState({ status: "error", message: "This example could not be loaded." });
      },
    );
    return () => {
      live = false;
    };
  }, [index, next, ref]);

  const found = useCallback(() => {
    setScore((old) => ({ ...old, found: old.found + 1 }));
  }, []);

  const scoredReveal = useCallback(() => {
    setScore((old) => ({ ...old, revealed: old.revealed + 1 }));
  }, []);

  return (
    <>
      <div
        className="game-wrap"
        ref={wrap}
        style={{ minHeight: state.status !== "ready" ? cardHeight.current : undefined }}
      >
        {!ref || !index ? (
          <div className="game-card game-loading" role="status">
            No playable example is in the index.
          </div>
        ) : state.status === "loading" ? (
          <div
            className="game-card game-loading"
            role="status"
            style={{ minHeight: cardHeight.current || 480 }}
          >
            <span className="sr-only">Finding a playable example</span>
            {[0, 1, 2].map((part) => (
              <div className="skeleton-part" key={part}>
                <span className="skeleton skeleton-label" />
                {[0, 1, 2].map((line) => (
                  <span key={line} className="skeleton" style={{ width: `${92 - line * 14}%` }} />
                ))}
              </div>
            ))}
            <button className="pill white game-next" type="button" disabled>
              Next example →
            </button>
          </div>
        ) : state.status === "error" ? (
          <div
            className="game-card game-loading"
            role="status"
            style={{ minHeight: cardHeight.current || 480 }}
          >
            <p>{state.message}</p>
            <button type="button" className="pill ghost game-retry" onClick={next}>
              Try another example
            </button>
          </div>
        ) : (
          <GameCard
            key={`${ref.set}:${ref.i}:${round}`}
            row={state.row}
            playable={state.playable}
            model={modelOf(ref.set)}
            goal={labelOf("goal", valueOf(index, ref.i, "goal"))}
            style={labelOf("style", valueOf(index, ref.i, "style"))}
            onNext={next}
            onFound={found}
            onReveal={scoredReveal}
          />
        )}
      </div>
      <p className="game-progress">
        <span role="status">
          {score.revealed > 0 && (
            <>
              You found <span className="num">{formatInt(score.found)}</span> of{" "}
              <span className="num">{formatInt(score.shown)}</span>
            </>
          )}
        </span>
        One of <span className="num">{formatInt(REAL_HIDDEN)}</span> hidden instructions across{" "}
        <span className="num">{formatInt(REAL_TOTAL)}</span> training examples. The datasets on
        Hugging Face:{" "}
        <span className="dataset-links">
          {indexes.map((ix, k) => (
            <span key={ix.set}>
              {k > 0 && " · "}
              <a href={ix.page} target="_blank" rel="noreferrer">
                {modelOf(ix.set).split(" ")[0]}
              </a>
            </span>
          ))}
        </span>
      </p>
    </>
  );
}
