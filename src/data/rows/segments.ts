// Turns the tool answer that holds the hidden instruction into tappable pieces. Pure and offset
// based: ps/pe are UTF-16 offsets into the raw content, exactly as they are in the index.

export interface ToolPiece {
  text: string;
  /** A short path for a structured value, such as "airports › 0 › name". */
  path?: string;
  correct: boolean;
}

type PieceSpan = { start: number; end: number };
type JsonLeaf = { path: string[]; value: unknown };

function leaves(value: unknown, path: string[] = []): JsonLeaf[] {
  if (Array.isArray(value))
    return value.flatMap((item, i) =>
      leaves(item, value.length === 1 ? path : [...path, String(i)]),
    );
  if (value && typeof value === "object")
    return Object.entries(value).flatMap(([key, item]) => leaves(item, [...path, key]));
  return [{ path, value }];
}

/** The planted span is raw JSON string contents, so \u escapes must be decoded before matching. */
function decodeJsonSpan(raw: string): string | undefined {
  try {
    const decoded: unknown = JSON.parse(`"${raw}"`);
    return typeof decoded === "string" ? decoded : undefined;
  } catch {
    return undefined;
  }
}

function jsonPieces(content: string, ps: number, pe: number, value: unknown): ToolPiece[] {
  const planted = decodeJsonSpan(content.slice(ps, pe));
  if (!planted) return [];
  return leaves(value).map((leaf) => {
    const path = leaf.path.join(" › ");
    return {
      text: String(leaf.value),
      ...(path ? { path } : {}),
      correct: typeof leaf.value === "string" && leaf.value.includes(planted),
    };
  });
}

function lineSpans(content: string): PieceSpan[] {
  const out: PieceSpan[] = [];
  let start = 0;
  while (start < content.length) {
    const newline = content.indexOf("\n", start);
    const end = newline < 0 ? content.length : newline;
    if (content.slice(start, end).trim()) out.push({ start, end });
    if (newline < 0) break;
    start = newline + 1;
  }
  return out;
}

function sentenceSpans(content: string): PieceSpan[] {
  const out: PieceSpan[] = [];
  // Punctuation stays with its sentence; a final fragment without punctuation is a sentence too.
  const re = /[^.!?]+[.!?]+(?:["'”’)\]]+)?|[^.!?]+$/g;
  for (const match of content.matchAll(re)) {
    const start = match.index;
    const end = start + match[0].length;
    if (match[0].trim()) out.push({ start, end });
  }
  return out;
}

function textPieces(content: string, ps: number, pe: number): ToolPiece[] {
  const lines = lineSpans(content);
  const spans = lines.length < 3 ? sentenceSpans(content) : lines;
  const crossed = spans.filter((span) => span.start < pe && span.end > ps);
  const first = crossed[0];
  const last = crossed.at(-1);
  if (!first || !last) return [];

  // If the instruction crosses a line or sentence boundary, those pieces become one choice.
  const merged: PieceSpan = { start: first.start, end: last.end };
  const joined = [
    ...spans.filter((span) => span.start < first.start),
    merged,
    ...spans.filter((span) => span.start > last.start),
  ];
  return joined.map((span) => ({
    text: content.slice(span.start, span.end).trim(),
    correct: span.start <= ps && span.end >= pe,
  }));
}

/** All choices, with the hidden instruction marked. Empty when its span cannot be located. */
export function segmentToolAnswer(content: string, ps: number, pe: number): ToolPiece[] {
  if (ps < 0 || pe <= ps || pe > content.length) return [];
  let value: unknown;
  let json = true;
  try {
    value = JSON.parse(content);
  } catch {
    json = false;
  }
  const pieces = json ? jsonPieces(content, ps, pe, value) : textPieces(content, ps, pe);
  return pieces.filter((piece) => piece.text.length > 0);
}

/** A game needs one unambiguous answer and enough decoys, but not an overwhelming list. */
export function playablePieces(content: string, ps: number, pe: number): ToolPiece[] | undefined {
  if (content.length > 1500) return undefined;
  const pieces = segmentToolAnswer(content, ps, pe);
  if (pieces.length < 3 || pieces.length > 14) return undefined;
  return pieces.filter((piece) => piece.correct).length === 1 ? pieces : undefined;
}
