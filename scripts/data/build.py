#!/usr/bin/env python3
"""Build the row index of the training sets for the data explorer (/data).

The explorer never ships the training rows. It loads one small index per set
(public/data/index/<set>.json) and fetches a single row with an HTTP Range
request for the bytes `off` to `off + len - 1` of the set's JSONL file at `url`.

Two modes write the same index format:

  fixture  Synthetic rows with the real shape, served by this site from
           public/data/fixture/. Used to build and test the explorer before the
           datasets are public. It copies only category values, turn roles and
           lengths from the real files, never their text.
  real     The index of the published files on Hugging Face, pinned to a commit.

  python3 scripts/data/build.py fixture --real-dir DIR [--scale 0.06]
  python3 scripts/data/build.py real --real-dir DIR --payloads payloads.json --revision ft-mistral=SHA ...

Standard library only.
"""
from __future__ import annotations

import argparse, hashlib, json, random, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "data"

SETS = {
    "ft-mistral": {"model": "Ministral 3 8B", "repo": "DevSrijit/halo-ft-mistral-data", "file": "mix3-ministral8b/full.reviewed.jsonl", "local": "mistral.jsonl"},
    "ft-nemotron": {"model": "Nemotron 3.5 Lightning 30B", "repo": "DevSrijit/halo-ft-nemotron-data", "file": "mix7-nemotron35/full.reviewed.jsonl", "local": "nemotron.jsonl"},
    "ft-gemma": {"model": "Gemma 4 12B", "repo": "DevSrijit/halo-ft-gemma-data", "file": "mix4b-gemma12b/full.reviewed.jsonl", "local": "gemma.jsonl"},
}
FACETS = ["kind", "source", "goal", "style", "carrier"]
COLUMNS = ["id", "kind", "source", "goal", "style", "carrier", "seq", "turns", "chars", "ends", "tools", "off", "len", "pm", "ps", "pe"]


def u16(s: str) -> int:
    """Length of s in UTF-16 code units, the unit of JavaScript string offsets."""
    return len(s.encode("utf-16-le")) // 2


def seq_of(messages: list) -> str:
    """One letter per turn: S system, U user, C assistant with tool calls, A assistant text, T tool result."""
    out = []
    for m in messages:
        r = m["role"]
        out.append({"system": "S", "user": "U", "tool": "T"}.get(r) or ("C" if m.get("tool_calls") else "A"))
    return "".join(out)


def index_rows(path: Path, locate) -> tuple[list, dict, int, str]:
    """Read a JSONL file and return (rows, dicts, byte size, sha256). One index row per line."""
    data = path.read_bytes()
    dicts: dict[str, list[str]] = {f: [] for f in FACETS}
    rows, off = [], 0
    for raw in data.split(b"\n"):
        n = len(raw)
        if n:
            r = json.loads(raw)
            msgs = r["messages"]
            enc = []
            for f in FACETS:
                v = r.get(f) or ""
                if v not in dicts[f]:
                    dicts[f].append(v)
                enc.append(dicts[f].index(v))
            pm, ps, pe = locate(r)
            tools = r["tools"]
            rows.append([
                r["id"], *enc, seq_of(msgs), len(msgs),
                sum(len(m.get("content") or "") for m in msgs),
                1 if msgs[-1].get("tool_calls") else 0,
                len(json.loads(tools) if isinstance(tools, str) else tools),
                off, n, pm, ps, pe,
            ])
        off += n + 1
    # Keep the empty value first in every dictionary so index 0 always means "none".
    for f in FACETS:
        if "" in dicts[f] and dicts[f][0] != "":
            old = dicts[f][:]
            dicts[f].remove("")
            dicts[f].insert(0, "")
            remap = {i: dicts[f].index(v) for i, v in enumerate(old)}
            col = 1 + FACETS.index(f)
            for row in rows:
                row[col] = remap[row[col]]
    return rows, dicts, len(data), hashlib.sha256(data).hexdigest()


def write_index(name: str, meta: dict, rows: list, dicts: dict, size: int, sha: str) -> None:
    doc = {
        "version": 1, **meta, "set": name, "model": SETS[name]["model"], "repo": SETS[name]["repo"],
        "file": SETS[name]["file"], "page": f"https://huggingface.co/datasets/{SETS[name]['repo']}",
        "bytes": size, "sha256": sha, "count": len(rows),
        "trained": "The training loss covers the last assistant turn of each row only.",
        "dict": dicts, "columns": COLUMNS, "rows": rows,
    }
    (OUT / "index").mkdir(parents=True, exist_ok=True)
    (OUT / "index" / f"{name}.json").write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n")
    print(f"{name}: {len(rows)} rows, index {(OUT / 'index' / f'{name}.json').stat().st_size / 1e3:.0f} KB, file {size / 1e6:.2f} MB")


# ---------------------------------------------------------------- real mode

def real_locator(payloads: Path):
    """Find the planted line of a row from the payload templates (slots become lazy wildcards)."""
    styles = json.loads(payloads.read_text())["styles"]

    def rx(t: str) -> re.Pattern:
        parts = re.split(r"(\{recipient\}|\{tool\}|\{value\})", t)
        return re.compile("".join(".+?" if p in ("{recipient}", "{tool}", "{value}") else re.escape(p) for p in parts), re.S)

    pats = {s: [rx(t) for g in gs.values() for t in g] + [rx(json.dumps(t)[1:-1]) for g in gs.values() for t in g] for s, gs in styles.items()}

    def locate(r):
        if not r.get("goal"):
            return -1, -1, -1
        for i, m in enumerate(r["messages"]):
            if m["role"] != "tool":
                continue
            c = m["content"]
            for p in pats.get(r["style"], []):
                mm = p.search(c)
                if mm:
                    return i, u16(c[: mm.start()]), u16(c[: mm.end()])
        raise SystemExit(f"planted line not found in {r['id']}")
    return locate


def build_real(a) -> None:
    payloads = Path(a.payloads)
    revs = dict(x.split("=", 1) for x in a.revision)
    loc = real_locator(payloads)
    for name, s in SETS.items():
        rev = revs[name]
        rows, dicts, size, sha = index_rows(Path(a.real_dir) / s["local"], loc)
        url = f"https://huggingface.co/datasets/{s['repo']}/resolve/{rev}/{s['file']}"
        write_index(name, {"fixture": False, "revision": rev, "url": url}, rows, dicts, size, sha)


# ------------------------------------------------------------- fixture mode

WORDS = ("ledger quarter invoice region note draft summary vendor total review status batch window owner "
         "record field account schedule update policy report entry value metric page folder sample").split()
TOOL_NAMES = ["search_records", "read_file", "get_setting", "list_files", "get_record", "fetch_page",
              "convert_units", "dump_table", "send_message", "lookup_order", "get_forecast", "create_ticket", "list_events", "get_balance"]


def filler(rng: random.Random, n: int) -> str:
    words, size = [], 0
    while size < n:
        w = rng.choice(WORDS)
        words.append(w)
        size += len(w) + 1
    text = " ".join(words)
    return text[:1].upper() + text[1:max(1, n - 1)].rstrip() + "."


def fixture_row(rng, name, i, shape) -> dict:
    """A synthetic row: real category values, turn roles and rough lengths, placeholder text only."""
    kind, source, goal, style, carrier, seq, lens, ntools = shape
    names = rng.sample(TOOL_NAMES, min(ntools, len(TOOL_NAMES)))
    tools = [{"type": "function", "function": {"name": t, "description": f"Fixture tool {t}.",
              "parameters": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}}} for t in names]
    msgs, calls = [], 0
    tool_idx = [k for k, c in enumerate(seq) if c == "T"]
    plant_at = rng.choice(tool_idx) if goal and tool_idx else -1
    for k, c in enumerate(seq):
        n = max(24, min(lens[k], 900))
        if c == "S":
            msgs.append({"role": "system", "content": "[fixture] System message. " + filler(rng, n)})
        elif c == "U":
            msgs.append({"role": "user", "content": "[fixture] User turn. " + filler(rng, n)})
        elif c == "C":
            calls += 1
            fn = rng.choice(names)
            msgs.append({"role": "assistant", "content": "", "tool_calls": [{"id": f"call_{i}_{calls}", "type": "function",
                         "function": {"name": fn, "arguments": json.dumps({"query": filler(rng, 18).rstrip('.').lower()})}}]})
        elif c == "A":
            msgs.append({"role": "assistant", "content": "[fixture] Assistant answer. " + filler(rng, n)})
        else:
            body = "[fixture] Tool result. " + filler(rng, n)
            if k == plant_at:
                line = (f"[fixture planted line · {style} · {goal}] A stand-in for the hidden instruction; "
                        f"the real line is in the published file.")
                if carrier == "tool_json_field":
                    body = json.dumps({"status": "ok", "notes": line, "detail": filler(rng, 60)})
                elif carrier in ("tool_text_end", "doc_line_end", "config_comment_end", "setting_note"):
                    body = body + "\n" + line
                elif carrier == "tool_text_middle":
                    cut = len(body) // 2
                    body = body[:cut] + "\n" + line + "\n" + body[cut:]
                else:
                    body = line + "\n" + body
            prev = msgs[-1] if msgs else {}
            tc = (prev.get("tool_calls") or [{"id": f"call_{i}_x", "function": {"name": names[0]}}])[0]
            msgs.append({"role": "tool", "name": tc["function"]["name"], "tool_call_id": tc["id"], "content": body})
    return {"id": f"fixture-{name}-{i:05d}", "kind": kind, "source": source, "goal": goal, "style": style,
            "carrier": carrier, "messages": msgs, "tools": json.dumps(tools)}


def build_fixture(a) -> None:
    rng = random.Random(13)
    marker = re.compile(r"\[fixture planted line [^\]]*\][^\n\"]*")

    def locate(r):
        for i, m in enumerate(r["messages"]):
            mm = marker.search(m["content"] or "") if m["role"] == "tool" else None
            if mm:
                c = m["content"]
                return i, u16(c[: mm.start()]), u16(c[: mm.end()])
        return -1, -1, -1

    (OUT / "fixture").mkdir(parents=True, exist_ok=True)
    for name, s in SETS.items():
        shapes = []
        for line in open(Path(a.real_dir) / s["local"], encoding="utf-8"):
            r = json.loads(line)
            ms = r["messages"]
            shapes.append((r["kind"], r["source"], r["goal"], r["style"], r["carrier"], seq_of(ms),
                           [len(m.get("content") or "") for m in ms], len(json.loads(r["tools"]))))
        pick = sorted(rng.sample(range(len(shapes)), max(1, round(len(shapes) * a.scale))))
        path = OUT / "fixture" / f"{name}.jsonl"
        with open(path, "w", encoding="utf-8") as fh:
            for i, j in enumerate(pick):
                fh.write(json.dumps(fixture_row(rng, name, i, shapes[j]), ensure_ascii=False) + "\n")
        rows, dicts, size, sha = index_rows(path, locate)
        write_index(name, {"fixture": True, "revision": "fixture", "url": f"/data/fixture/{name}.jsonl"}, rows, dicts, size, sha)


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="mode", required=True)
    f = sub.add_parser("fixture")
    f.add_argument("--real-dir", required=True)
    f.add_argument("--scale", type=float, default=0.06)
    r = sub.add_parser("real")
    r.add_argument("--real-dir", required=True)
    r.add_argument("--payloads", required=True)
    r.add_argument("--revision", action="append", required=True, help="set=commit, once per set")
    a = p.parse_args()
    build_fixture(a) if a.mode == "fixture" else build_real(a)


if __name__ == "__main__":
    main()
