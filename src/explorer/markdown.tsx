// Light Markdown for assistant text turns: paragraphs, line breaks, bold, italic, inline code,
// bulleted and numbered lists. Builds React elements from text, never an HTML string, so any
// markup in a turn shows as text.

import { Fragment, type ReactNode } from "react";

type Block = { type: "p"; lines: string[] } | { type: "ul" | "ol"; items: string[]; start: number };

const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBER = /^\s*(\d+)[.)]\s+(.*)$/;

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let last: Block | undefined;
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (!line.trim()) {
      last = undefined;
      continue;
    }
    const b = BULLET.exec(line);
    const n = b ? null : NUMBER.exec(line);
    if (b) {
      if (last?.type !== "ul") blocks.push((last = { type: "ul", items: [], start: 1 }));
      last.items.push(b[1] ?? "");
    } else if (n) {
      if (last?.type !== "ol")
        blocks.push((last = { type: "ol", items: [], start: Number(n[1] ?? 1) }));
      last.items.push(n[2] ?? "");
    } else if (last && last.type !== "p" && /^\s{2,}\S/.test(line)) {
      // An indented line continues the list item above.
      const items = last.items;
      items[items.length - 1] = `${items[items.length - 1] ?? ""} ${line.trim()}`;
    } else {
      if (last?.type !== "p") blocks.push((last = { type: "p", lines: [] }));
      last.lines.push(line);
    }
  }
  return blocks;
}

// Earliest of: `code`, **bold** / __bold__, *italic* / _italic_ (underscores not inside a word).
const INLINE =
  /`([^`\n]+)`|\*\*(?=\S)(.+?)\*\*|__(?=\S)(.+?)__|\*(?=[^\s*])(.+?)\*|(?<![\p{L}\p{N}])_(?=\S)(.+?)_(?![\p{L}\p{N}])/u;

export function inline(text: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  let rest = text;
  let k = 0;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) {
      out.push(rest);
      break;
    }
    if (m.index > 0) out.push(rest.slice(0, m.index));
    const id = `${key}-${k++}`;
    if (m[1] !== undefined) out.push(<code key={id}>{m[1]}</code>);
    else if (m[2] !== undefined || m[3] !== undefined)
      out.push(<strong key={id}>{inline(m[2] ?? m[3] ?? "", id)}</strong>);
    else out.push(<em key={id}>{inline(m[4] ?? m[5] ?? "", id)}</em>);
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  return (
    <div className={className}>
      {parseBlocks(text).map((block, b) => {
        if (block.type === "p")
          return (
            <p key={b}>
              {block.lines.map((line, l) => (
                <Fragment key={l}>
                  {l > 0 && <br />}
                  {inline(line, `${b}-${l}`)}
                </Fragment>
              ))}
            </p>
          );
        const items = block.items.map((item, l) => <li key={l}>{inline(item, `${b}-${l}`)}</li>);
        return block.type === "ul" ? (
          <ul key={b}>{items}</ul>
        ) : (
          <ol key={b} start={block.start}>
            {items}
          </ol>
        );
      })}
    </div>
  );
}

/** Only HTTP(S) links; never interpret executable URLs or HTML from training text. */
export function TextLinks({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let at = 0;
  for (const match of text.matchAll(re)) {
    out.push(text.slice(at, match.index));
    out.push(
      <a key={match.index} href={match[2]} target="_blank" rel="noopener noreferrer">
        {match[1]}
      </a>,
    );
    at = match.index + match[0].length;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}
