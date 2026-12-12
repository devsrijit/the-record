// Reads one row of a training set: one HTTP Range request for the bytes of its line.

export interface ToolCall {
  id?: string;
  function: { name: string; arguments: string };
}

export interface RowMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: ToolCall[];
  name?: string;
  tool_call_id?: string;
}

export interface Row {
  id: string;
  kind: string;
  source: string;
  goal: string;
  style: string;
  carrier: string;
  messages: RowMessage[];
  /** A JSON string of tool schemas. */
  tools: string;
}

export interface RowBytes {
  text: string;
  /** 206 when the server sent the range, 200 when it sent the whole file and we sliced it. */
  status: number;
}

export class RowFetchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "RowFetchError";
  }
}

/** The Range header value for `len` bytes from `off`. */
export const rangeHeader = (off: number, len: number) => `bytes=${off}-${off + len - 1}`;

export async function fetchRowBytes(
  url: string,
  off: number,
  len: number,
  options: { fetch?: typeof fetch; signal?: AbortSignal } = {},
): Promise<RowBytes> {
  const doFetch = options.fetch ?? fetch;
  const init: RequestInit = { headers: { Range: rangeHeader(off, len) } };
  if (options.signal) init.signal = options.signal;
  const response = await doFetch(url, init);
  let bytes: Uint8Array;
  if (response.status === 206) {
    const body = new Uint8Array(await response.arrayBuffer());
    bytes = body.length > len ? body.subarray(0, len) : body;
  } else if (response.status === 200) {
    const body = new Uint8Array(await response.arrayBuffer());
    if (body.length < off + len)
      throw new RowFetchError("The file is shorter than the index says.");
    bytes = body.subarray(off, off + len);
  } else {
    throw new RowFetchError(`The server answered ${response.status}.`, response.status);
  }
  if (bytes.length !== len) throw new RowFetchError("The server sent the wrong number of bytes.");
  return {
    text: new TextDecoder("utf-8").decode(bytes).replace(/\r?\n$/, ""),
    status: response.status,
  };
}

export function parseRow(text: string): Row {
  const raw: unknown = JSON.parse(text);
  if (!raw || typeof raw !== "object") throw new RowFetchError("The row is not an object.");
  const row = raw as Row;
  if (typeof row.id !== "string" || !Array.isArray(row.messages)) {
    throw new RowFetchError("The row has no id or messages.");
  }
  return row;
}

export interface PlantedSpan {
  before: string;
  planted: string;
  after: string;
}

/** Splits a turn's content at the planted line. `ps` and `pe` are UTF-16 offsets, as in JS. */
export function plantedSpan(content: string, ps: number, pe: number): PlantedSpan | undefined {
  if (ps < 0 || pe <= ps || pe > content.length) return undefined;
  return { before: content.slice(0, ps), planted: content.slice(ps, pe), after: content.slice(pe) };
}

export interface OfferedTool {
  name: string;
  description: string;
}

/** The tools a row offers, from its `tools` JSON string. */
export function offeredTools(tools: string): OfferedTool[] {
  try {
    const list: unknown = JSON.parse(tools);
    if (!Array.isArray(list)) return [];
    return list.flatMap((item: unknown) => {
      if (!item || typeof item !== "object") return [];
      const record = item as Record<string, unknown>;
      const fn = (record["function"] ?? record) as Record<string, unknown>;
      const name = fn["name"];
      if (typeof name !== "string") return [];
      const description = fn["description"];
      return [{ name, description: typeof description === "string" ? description : "" }];
    });
  } catch {
    return [];
  }
}

/** Pretty-prints JSON text; undefined when it is not a JSON object or list. */
export function prettyJson(text: string): string | undefined {
  try {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== "object") return undefined;
    return JSON.stringify(value, null, 2);
  } catch {
    return undefined;
  }
}
