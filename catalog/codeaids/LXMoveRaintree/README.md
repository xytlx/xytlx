# LXMoveRaintree

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find renamed or moved text files across two versions, confirm the matches you trust and review the actual line changes. Works offline without a repository. [简体中文](README.zh-CN.md)

![A sample rename review with file links and highlighted edits](docs/preview.png)

## Open the desktop tool

Double-click **LXMoveRaintree.html** in a recent desktop Chrome or Edge browser. No server, installation or account is needed. Start with the marked sample. Select layers.ts, inspect renderer.ts and confirm the move. The split view shows the changed opacity and an added visibility check. Undo reverses the decision.

1. Choose **Import snapshots**. On each side choose UTF-8 text files, select a folder or paste an array such as `[{"path":"src/map.txt","text":"rain\nsky"}]`. A folder keeps paths below its root. Individual files use basenames. Choosing files replaces that side of the draft. Use `[]` for an empty side. If a folder contains binary files, select only relevant text files or supply JSON instead.
2. Select **Compare snapshots**. Matching paths are reserved first. Click an old file. The highlighted line is a preview. Check the new file selector to compare other available paths. Adjust minimum similarity to filter suggestions. Look at the two full paths above the diff before confirming.
3. **Confirm move** reserves both files. **Reject** excludes just that combination. Undo reverses up to 100 recent decisions. Select a confirmed move to unlink it. The map counts same paths, suggestions and confirmed moves in pairs. The unpaired number counts individual files on both sides, including pending suggestions.
4. Choose **Export** to save the confirmed mapping, unpaired paths or a JSON report. CSV has stable English fields and prefixes potential spreadsheet formulas with an apostrophe. JSON keeps original paths and includes the source type, candidates, decisions and changed lines for paired files. Reports do not save a resumable workspace. Save what you need before closing or reloading.

Only English and Simplified Chinese are available. The first launch and invalid preferences use English. An explicit choice is saved locally when the browser allows it. If storage is blocked the switch still works for the current page. Imported data, code and machine keys never change language.

## How to read the score

Exact nonblank text scores 100. For other files the score combines Dice overlap of distinct trimmed nonblank lines (36%) and three-character fragments of the joined lines (54%) with path evidence (10%). Path points use the same basename, non-root directory and extension, ignoring case for hints only. Non-identical scores are capped at 99. Blank text and paths without any text overlap cannot generate a suggestion. The shared-lines denominator is the larger distinct line count.

An above-threshold candidate is suggested only when both files prefer each other, with a lead of at least five points over any runner-up. Repeated normalized text and near ties are flagged. These scores are hints, not probabilities. Short texts, generated files, reordered lines and duplicated templates need special care. A same-path replacement is still paired by path. You can manually choose an available target below the threshold. The line diff uses exact text including line terminators, so formatting edits may appear even with high similarity. No binary comparison, history inspection, Git commands, file renaming or automatic directory watching.

## Privacy

The page reads only selected files and pasted data. The only preference saved locally is language. All comparison runs in memory. The page makes no network requests. Exports include relative paths and may include sensitive text. Inspect them before sharing. The adapter sends results to its caller. Connected assistants have their own privacy settings.

## Optional CLI and MCP

Extract **LXMoveRaintree-Adapter.zip** and keep the files together. Use Node.js 20 or later. In the source archive, first enter the adapter directory.

### Try it in PowerShell

```powershell
node main.cjs --help
Get-Content -Raw -Encoding utf8 example.json | node main.cjs compare
node main.cjs --lang zh-CN --help
```

In a POSIX shell use `node main.cjs compare < example.json`. To use other data, make a separate UTF-8 JSON file with the same keys. For non-ASCII pipelines use a UTF-8 shell such as PowerShell 7. CLI mode reads one JSON object from standard input and returns a JSON report. Invalid input yields a short message on standard error and exit code 1.

## Connect manually

1. In a trusted MCP client, add a local stdio server. Use command `node` (or its absolute path) and the absolute path to the extracted main.cjs as the first argument. A terminal running `node main.cjs` with no arguments waits for protocol messages. Exit by closing stdin.
2. For clients that accept this configuration shape, replace the placeholder before saving. Use forward slashes or escaped backslashes. Other clients may use different settings. There is no automatic setup.

```json
{
  "mcpServers": {
    "LXMoveRaintree": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-adapter>/main.cjs", "--lang", "en"]
    }
  }
}
```

3. Reopen the connection, discover `pair_snapshots` and submit inline text only. The client handles initialize with version 2025-11-25, notifications/initialized, then tools/list and tools/call. With a connected client the following example is a single request after initialization.

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"pair_snapshots","arguments":{"old":[{"path":"old.txt","text":"sky\nblue"}],"new":[{"path":"notes.txt","text":"sky\ngreen"}],"decisions":[{"from":"old.txt","to":"notes.txt","action":"accept"}]}}}
```

The first pair is a move from old.txt to notes.txt. Line 2 loses blue and gains green. Both unpaired arrays are empty. Use `decisions: []` on the first pass and choose a threshold as needed. Only send accept after confirming the association. This example deliberately accepts a weak match. Use reject to exclude one edge. Resend both snapshots and all decisions every time. A tool result exposes structuredContent and the same JSON as text. Check isError and JSON-RPC errors before trusting a response.

## Boundaries

- The two arrays contain unique, case-sensitive relative paths with / separators and text. No drives, traversal, controls or absolute paths. Up to 240 UTF-16 units per path, 24,000 per file, 300 lines per file and 160,000 text units per side, at most 60 files per side. No NUL, broken Unicode or binary inputs. Limit each line of MCP input or entire CLI input to 2 MiB. Use UTF-8, one JSON-RPC object per line with escaped text newlines.
- The default threshold is 65, range 1–100. Same paths are reserved first. Other pairs require an explicit accept, including exact copies. Decisions use from, to and action (accept or reject). Up to 3,600 unique decisions. Candidates and path hints are heuristic. Files remain untouched.
- Tool descriptions and errors default to English. Add `--lang zh-CN` for Simplified Chinese. Protocol identifiers, reports and input text keep their original form. No preference files are written.
- This process does not open submitted paths. Reports can contain source text. A connected client may send data to a model or keep history. Review its settings and treat returned text as untrusted.

## Build and check

The **LXMoveRaintree-Source.zip** archive contains the source, tests and standalone page. From its project root run these commands with Node.js 20 or later.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The build inlines local code, styles, data and license into the HTML. No package install is needed for the build or the Node tests. See [desktop checks and tested versions](docs/testing.md) for the optional Playwright tests. Use SHA256SUMS.txt to compare the three downloads with their listed SHA-256 values. This initial version does not migrate any data. Keep previous files separately to switch versions. [MIT license](LICENSE) · [Rights](RIGHTS.md)
