import { describe, expect, it } from "vitest";

import { fetchRowBytes, rangeHeader } from "@/data/rows/fetch-row";

const file = new TextEncoder().encode('{"id":"a"}\n{"id":"ü-b"}\n{"id":"c"}\n');
const off = 11;
const len = new TextEncoder().encode('{"id":"ü-b"}\n').length;

describe("fetching one row by byte range", () => {
  it("asks for the row's bytes, inclusive", () => {
    expect(rangeHeader(11, 14)).toBe("bytes=11-24");
  });

  it("reads a 206 answer as the row", async () => {
    let asked = "";
    const fake = (async (_url: string, init?: RequestInit) => {
      asked = new Headers(init?.headers).get("Range") ?? "";
      return new Response(file.slice(off, off + len), { status: 206 });
    }) as typeof fetch;
    const { text, status } = await fetchRowBytes("/x.jsonl", off, len, { fetch: fake });
    expect(asked).toBe(rangeHeader(off, len));
    expect(status).toBe(206);
    expect(JSON.parse(text)).toEqual({ id: "ü-b" });
  });

  it("slices the row out of a 200 answer with the whole file", async () => {
    const fake = (async () => new Response(file, { status: 200 })) as typeof fetch;
    const { text, status } = await fetchRowBytes("/x.jsonl", off, len, { fetch: fake });
    expect(status).toBe(200);
    expect(JSON.parse(text)).toEqual({ id: "ü-b" });
  });

  it("fails clearly on an error answer", async () => {
    const fake = (async () => new Response("", { status: 404 })) as typeof fetch;
    await expect(fetchRowBytes("/x.jsonl", off, len, { fetch: fake })).rejects.toThrow("404");
  });
});
