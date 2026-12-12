import { readFile } from "node:fs/promises";

import { afterEach, describe, expect, it, vi } from "vitest";

import { Route } from "@/routes/data[.]md";
import { SITE } from "@/site";

const serve = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
  const bytes = new Uint8Array(await readFile(`public${url.pathname}`));
  const range = /bytes=(\d+)-(\d+)/.exec(new Headers(init?.headers).get("Range") ?? "");
  if (!range) return new Response(bytes, { status: 200 });
  return new Response(bytes.slice(Number(range[1]), Number(range[2]) + 1), { status: 206 });
}) as typeof fetch;

afterEach(() => vi.unstubAllGlobals());

describe("/data.md", () => {
  it("lists all three sets with counts, index links and the example with its hidden instruction marked", async () => {
    vi.stubGlobal("fetch", serve);
    const handlers = Route.options.server?.handlers;
    if (!handlers || typeof handlers !== "object" || typeof handlers.GET !== "function") {
      throw new Error("Expected a GET handler.");
    }
    const response: unknown = await Reflect.apply(handlers.GET, undefined, [
      { request: new Request("http://localhost:8080/data.md") },
    ]);
    if (!(response instanceof Response)) throw new Error("Expected a Response.");
    const text = await response.text();
    for (const set of ["ft-mistral", "ft-nemotron", "ft-gemma"]) {
      expect(text).toContain(`(\`${set}\`)`);
      expect(text).toContain(`${SITE.url.replace(/\/$/, "")}/data/index/${set}.json`);
    }
    expect(text).toContain("## The example");
    expect(text).toContain("<hidden-instruction>");
    expect(text).toContain("What the hidden instructions try to do (`goal`)");
    expect(text).toContain("Range: bytes=off-(off+len-1)");
  });
});
