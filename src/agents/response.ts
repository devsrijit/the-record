/** A text response for agent files: UTF-8, cacheable for a short time, readable from any origin. */
export function textResponse(body: string, type: string): Response {
  return new Response(body, {
    headers: {
      "content-type": `${type}; charset=utf-8`,
      "cache-control": "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}
