import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "The Record" },
      { name: "description", content: "The Record — coming soon." },
      { property: "og:title", content: "The Record" },
      { property: "og:description", content: "The Record — coming soon." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center text-center font-serif"
      style={{ backgroundColor: "#000" }}
    >
      <h1 className="text-5xl text-white">The Record</h1>
      <p className="mt-4 text-lg text-neutral-400">Coming soon.</p>
    </main>
  );
}
