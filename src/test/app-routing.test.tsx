import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server the test lacks.
describe("routing", () => {
  const router = createRouter({ routeTree });
  const leaf = (path: string) => router.matchRoutes(path).at(-1)?.routeId;

  it("matches the home page", () => {
    expect(leaf("/")).toBe("/");
  });

  it("matches a writeup and its Markdown version as different routes", () => {
    expect(leaf("/ft-nemotron")).toBe("/$slug");
    expect(leaf("/ft-nemotron.md")).toBe("/{$slug}.md");
  });

  it("matches the agent files before the writeup route", () => {
    for (const path of [
      "/llms.txt",
      "/llms-full.txt",
      "/index.md",
      "/sitemap.xml",
      "/feed.xml",
      "/robots.txt",
    ]) {
      expect(leaf(path)).not.toBe("/$slug");
      expect(leaf(path)).not.toBe(rootRouteId);
    }
  });
});
