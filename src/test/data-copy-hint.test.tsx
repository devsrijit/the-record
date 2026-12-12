// The copy switch's quiet line: it shows the first time the switch appears in a session.

import { readFile } from "node:fs/promises";

import { render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { parseIndex, type RowIndex } from "@/data/rows/index-parse";
import { type RowRef } from "@/data/rows/examples";
import { Reader } from "@/explorer/Reader";

const load = async (set: string) =>
  parseIndex(JSON.parse(await readFile(`public/data/index/${set}.json`, "utf8")));

const COPIES: RowRef[] = [
  { set: "ft-mistral", i: 0 },
  { set: "ft-gemma", i: 0 },
];

const LINE = "Each model learned its own answer to the same conversation.";

const open = (index: RowIndex, copies: RowRef[]) =>
  render(
    <Reader
      index={index}
      i={0}
      position={1}
      selected={10}
      read={3}
      onRead={() => {}}
      onPrev={() => {}}
      onNext={() => {}}
      onRandom={() => {}}
      onClose={() => {}}
      copies={copies}
      onCopy={() => {}}
    />,
  );

beforeAll(() => {
  // jsdom has no element scrolling; the reader scrolls its own panel.
  Element.prototype.scrollTo = () => {};
});

beforeEach(() => {
  sessionStorage.clear();
  // The row bytes are not what this test is about: the line sits above the turn list.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("no network in tests"))),
  );
});

describe("the copy switch's line", () => {
  it("shows under the switch the first time it appears", async () => {
    const index = await load("ft-mistral");
    open(index, COPIES);
    expect(await screen.findByText(LINE)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Answer learned by" })).toBeInTheDocument();
  });

  it("does not show again once it has been shown", async () => {
    const index = await load("ft-mistral");
    const first = open(index, COPIES);
    await screen.findByText(LINE);
    first.unmount();

    const second = open(index, COPIES);
    await waitFor(() => expect(screen.queryByText(LINE)).not.toBeInTheDocument());
    expect(screen.getByRole("group", { name: "Answer learned by" })).toBeInTheDocument();
    second.unmount();
  });

  it("shows nothing when the id belongs to one set only", async () => {
    const index = await load("ft-mistral");
    open(index, [COPIES[0]!]);
    await waitFor(() => expect(screen.queryByText(LINE)).not.toBeInTheDocument());
    expect(screen.queryByRole("group", { name: "Answer learned by" })).not.toBeInTheDocument();
  });
});
