// @lovable.dev/vite-tanstack-config already includes TanStack devtools, tanstackStart, viteReact,
// tailwindcss, tsConfigPaths, nitro (Cloudflare target), VITE_* env injection, the @ alias and
// error loggers. Do not add them again: duplicate plugins break the app. The Tailwind plugin is
// part of that preset; this project does not use Tailwind classes.
// Never set ssr.external or resolve.external, and never add compression: the Worker has no
// runtime module resolution, and hosting compresses at the edge.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import { recordContent } from "./vite/content";

export default defineConfig({
  plugins: [recordContent()],
  tanstackStart: {
    // Point TanStack Start's server entry at src/server.ts (the SSR error wrapper).
    server: { entry: "server" },
  },
});
