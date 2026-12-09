import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** A page path (`/` or `/ft-mistral`), and its Markdown twin. */
const PAGE_PATH = /^\/([a-z0-9-]*)\/?$/;
const markdownPath = (slug: string) => (slug ? `/${slug}.md` : "/index.md");

/**
 * True when the client asks for Markdown or plain text over HTML. A browser always lists
 * text/html, so it keeps getting the page; an agent sending `Accept: text/markdown` gets the
 * same writeup as Markdown instead of a 406.
 */
function wantsMarkdown(accept: string): boolean {
  const types = accept.split(",").map((part) => {
    const [type = "", ...params] = part.trim().toLowerCase().split(";");
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    return { type: type.trim(), q: q ? Number(q.slice(2)) : 1 };
  });
  const quality = (wanted: string) =>
    Math.max(0, ...types.filter((t) => t.type === wanted).map((t) => t.q));
  const markdown = Math.max(quality("text/markdown"), quality("text/plain"));
  return markdown > 0 && markdown > Math.max(quality("text/html"), quality("*/*") * 0.99);
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const url = new URL(request.url);
      const page = PAGE_PATH.exec(url.pathname);
      const isRead = request.method === "GET" || request.method === "HEAD";
      if (page && isRead && wantsMarkdown(request.headers.get("accept") ?? "")) {
        url.pathname = markdownPath(page[1] ?? "");
        const response = await handler.fetch(new Request(url, request), env, ctx);
        const negotiated = new Response(response.body, response);
        negotiated.headers.append("vary", "Accept");
        return negotiated;
      }
      const response = await normalizeCatastrophicSsrResponse(
        await handler.fetch(request, env, ctx),
      );
      if (page && isRead && (response.headers.get("content-type") ?? "").includes("text/html")) {
        // Point agents at the Markdown twin of every page, and say the answer depends on Accept.
        const linked = new Response(response.body, response);
        linked.headers.append(
          "link",
          `<${markdownPath(page[1] ?? "")}>; rel="alternate"; type="text/markdown"`,
        );
        linked.headers.append("vary", "Accept");
        return linked;
      }
      return response;
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
