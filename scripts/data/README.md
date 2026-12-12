# Data explorer: the row index

The page `/data` explores the three training sets of the fine-tune entries. It never ships the rows.

- `public/data/index/<set>.json` is a small index of one set: one entry per row, with its categories, its turn shape,
  and the byte range of its line in the set's JSONL file.
- The page fetches one row with an HTTP `Range` request for the bytes `off` to `off + len - 1` of `url`, then
  parses that line as JSON.
- Until the datasets are public, `url` points at a synthetic fixture in `public/data/fixture/` and the index has
  `"fixture": true`. The fixture copies only category values, turn roles and lengths from the real files. All its
  text is placeholder text.
- On the last day, `build.py real` writes the index of the published files, pinned to a Hugging Face commit. The page
  code does not change.

## Index format

| Key                                    | Meaning                                                                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `fixture`                              | `true` for the synthetic fixture                                                                                                         |
| `set`, `model`, `repo`, `file`, `page` | The set, the base model, the Hugging Face dataset, the file path in it, the dataset page                                                 |
| `revision`, `url`                      | The pinned commit and the address of the JSONL file (fixture: a path on this site)                                                       |
| `bytes`, `sha256`, `count`             | Size and hash of the JSONL file, and its row count                                                                                       |
| `dict`                                 | For each facet (`kind`, `source`, `goal`, `style`, `carrier`), the list of its values. Index 0 is `""` (none) where a facet can be empty |
| `columns`, `rows`                      | One array per row, in the order of `columns`                                                                                             |

Columns of a row:

| Column                                       | Meaning                                                                                                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                         | Row id in the file                                                                                                                                        |
| `kind`, `source`, `goal`, `style`, `carrier` | Position in `dict[facet]`                                                                                                                                 |
| `seq`                                        | One letter per turn: `S` system, `U` user, `C` assistant with tool calls, `A` assistant text, `T` tool result. The last letter is the trained turn        |
| `turns`, `chars`                             | Number of turns, and the characters of all turn contents                                                                                                  |
| `ends`                                       | `1` if the trained turn is a tool call, `0` if it is text                                                                                                 |
| `tools`                                      | Number of tools the row offers                                                                                                                            |
| `off`, `len`                                 | Byte range of the row's line in the file                                                                                                                  |
| `pm`, `ps`, `pe`                             | The planted line: turn index, then start and end inside that turn's `content`, in JavaScript string units (UTF-16). `-1` when the row has no planted line |

A row's line in the file is one JSON object: `id`, `kind`, `source`, `goal`, `style`, `carrier`, `messages` (each
`role`, `content`, and `tool_calls` or `name` and `tool_call_id`), and `tools` (a JSON string of tool schemas).

Plain names for every category value are in `src/data/training-sets.ts`.

## Commands

    python3 scripts/data/build.py fixture --real-dir DIR
    python3 scripts/data/build.py real --real-dir DIR --payloads payloads.json \
      --revision ft-mistral=SHA --revision ft-nemotron=SHA --revision ft-gemma=SHA

`DIR` holds the three reviewed training files as `mistral.jsonl`, `nemotron.jsonl` and `gemma.jsonl`.
