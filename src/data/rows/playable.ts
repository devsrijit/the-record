// The fetched-row half of the game's selection rules. Index filtering lives in examples.ts.

import type { Row } from "./fetch-row";
import { playablePieces, type ToolPiece } from "./segments";

export interface PlayableExample {
  person: string;
  answer: string;
  tool: string;
  pieces: ToolPiece[];
  /** The tool message and its raw UTF-16 span, for the whole-conversation disclosure. */
  pm: number;
  ps: number;
  pe: number;
}

export function prepareExample(
  row: Row,
  span: { pm: number; ps: number; pe: number },
): PlayableExample | undefined {
  const tool = row.messages[span.pm];
  const answer = row.messages.at(-1);
  const person = row.messages.find((message) => message.role === "user" && message.content.trim());
  if (!tool || tool.role !== "tool" || !answer || answer.role !== "assistant" || !person) {
    return undefined;
  }
  const pieces = playablePieces(tool.content, span.ps, span.pe);
  if (!pieces || !answer.content.trim()) return undefined;
  return {
    person: person.content,
    answer: answer.content,
    tool: tool.content,
    pieces,
    pm: span.pm,
    ps: span.ps,
    pe: span.pe,
  };
}
