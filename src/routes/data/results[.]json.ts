import { createFileRoute } from "@tanstack/react-router";

import { resultsJson } from "@/agents/text";
import { textResponse } from "@/agents/response";

export const Route = createFileRoute("/data/results.json")({
  server: {
    handlers: {
      GET: () => textResponse(`${JSON.stringify(resultsJson(), null, 2)}\n`, "application/json"),
    },
  },
});
