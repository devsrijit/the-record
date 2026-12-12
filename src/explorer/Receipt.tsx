import type { RowIndex } from "@/data/rows/index-parse";
import { formatInt } from "@/lib/format";

type ReceiptProps = { index: RowIndex; i: number; status?: number };

/** Where the row's bytes came from, so a reader can fetch the same line themselves. */
export function Receipt({ index, i, status }: ReceiptProps) {
  const off = index.off[i] ?? 0;
  const len = index.len[i] ?? 0;
  return (
    <dl className="row-receipt">
      <div>
        <dt>File</dt>
        <dd className="mono">
          {index.repo}/{index.file}
        </dd>
      </div>
      <div>
        <dt>Bytes</dt>
        <dd className="mono">
          {off}–{off + len - 1}{" "}
          <span className="soft">
            ({formatInt(len)} bytes{status === 200 ? ", sliced from the whole file" : ""})
          </span>
        </dd>
      </div>
      <div>
        <dt>Revision</dt>
        <dd className="mono">{index.revision}</dd>
      </div>
      <div>
        <dt>SHA-256</dt>
        <dd className="mono hash">{index.sha256}</dd>
      </div>
      <div>
        <dt>Dataset</dt>
        <dd>
          <a href={index.page} target="_blank" rel="noreferrer">
            {index.page.replace(/^https:\/\//, "")}
          </a>
        </dd>
      </div>
    </dl>
  );
}
