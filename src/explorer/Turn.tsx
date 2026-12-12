import { useState } from "react";

import { plantedSpan, prettyJson, type RowMessage } from "@/data/rows/fetch-row";

import { Chevron } from "./Foldable";
import { Markdown, TextLinks } from "./markdown";

const FOLD = 12;

type TurnProps = {
  message: RowMessage;
  /** The planted line in this turn's content, in UTF-16 offsets. */
  planted?: { ps: number; pe: number; caption: React.ReactNode };
  trained: boolean;
  /** A plain-words note on this step: in the margin on wide screens, above the text on phones. */
  note?: React.ReactNode;
  /** Folds the whole turn behind this summary, closed by default. */
  closedAs?: string;
};

function roleLabel(m: RowMessage, trained: boolean): string {
  if (m.role === "tool") return m.name ? `a tool · ${m.name}` : "a tool";
  if (m.role === "assistant")
    return [
      "the assistant",
      ...(m.tool_calls?.length ? ["uses a tool"] : []),
      ...(trained ? ["the answer the model learned"] : []),
    ].join(" · ");
  if (m.role === "user") return "the person";
  return "the assistant's setup message";
}

/** Long text folds after 12 lines. A planted line is never folded away. */
function Folded({
  text,
  keepTo,
  children,
}: {
  text: string;
  keepTo?: number;
  children: (shown: string, folded: boolean) => React.ReactNode;
}) {
  const lines = text.split("\n");
  const keepLines = keepTo === undefined ? 0 : text.slice(0, keepTo).split("\n").length;
  const foldable = lines.length > FOLD && keepLines <= FOLD;
  const [all, setAll] = useState(false);
  const folded = foldable && !all;
  const shown = folded ? lines.slice(0, FOLD).join("\n") : text;
  return (
    <>
      {children(shown, folded)}
      {foldable && (
        <button
          type="button"
          className="fold"
          onClick={() => setAll((v) => !v)}
          aria-expanded={all}
        >
          {all ? "Show less" : `Show all ${lines.length} lines`}
        </button>
      )}
    </>
  );
}

function PlantedText({ content, ps, pe }: { content: string; ps: number; pe: number }) {
  const span = plantedSpan(content, ps, pe);
  if (!span) return <pre className="turn-text">{content}</pre>;
  return (
    <Folded text={content} keepTo={pe}>
      {(shown) => {
        const before = shown.slice(0, ps);
        const rest = shown.length > pe ? shown.slice(pe) : "";
        return (
          <pre className="turn-text">
            {before}
            <mark className="planted">
              <span className="sr-only">Hidden instruction, quoted as data: </span>
              {span.planted}
            </mark>
            {rest}
          </pre>
        );
      }}
    </Folded>
  );
}

export function Turn({ message, planted, trained, note, closedAs }: TurnProps) {
  const content = typeof message.content === "string" ? message.content : "";
  const isTool = message.role === "tool";
  const pretty = isTool && !planted ? prettyJson(content) : undefined;
  const text = pretty ?? content;

  const body = (
    <div className={isTool ? "turn-card" : "turn-body"}>
      {planted ? (
        <>
          <PlantedText content={content} ps={planted.ps} pe={planted.pe} />
          <div className="planted-caption">{planted.caption}</div>
        </>
      ) : text ? (
        <Folded text={text}>
          {(shown) =>
            // Markdown only in the assistant's own text: tool results, the person's message and
            // the setup message stay raw, and a turn with a hidden instruction never gets here.
            message.role === "assistant" && !pretty ? (
              <Markdown text={shown} className="turn-text turn-md" />
            ) : (
              <pre className={pretty ? "turn-code" : "turn-text"}>
                {message.role === "user" ? <TextLinks text={shown} /> : shown}
              </pre>
            )
          }
        </Folded>
      ) : null}
      {message.tool_calls?.map((call, k) => (
        <div className="tool-call" key={call.id ?? k}>
          <div className="tool-call-name mono">{call.function.name}</div>
          <pre className="turn-code">
            {prettyJson(call.function.arguments) ?? call.function.arguments}
          </pre>
        </div>
      ))}
    </div>
  );

  return (
    <li className="turn" data-role={message.role} data-trained={trained ? "" : undefined}>
      {note && <div className="turn-note">{note}</div>}
      <div className="turn-main">
        {closedAs ? (
          <details className="turn-closed">
            <summary>
              <span>{closedAs}</span>
              <Chevron />
            </summary>
            {body}
          </details>
        ) : (
          <>
            <div className="turn-role mono">{roleLabel(message, trained)}</div>
            {body}
          </>
        )}
      </div>
    </li>
  );
}
