# LXReviewSedge

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Consolidate repeated review findings, compare the evidence behind each decision and see which files need another pass. [简体中文](README.zh-CN.md)

## Start offline

1. Double-click **LXReviewSedge.html** in a current desktop browser. No setup is required for this page. It starts with labeled sample data. Select a finding to compare the original reports.
2. Choose **New session** and paste one relative path per line. Use **Add round → Enter by hand** to select reviewed files and enter findings. Or use **Import JSON** to open a complete session. The **Use template** button shows an editable example. Add round accepts just one round object.
3. In **Stop rules** set your targets. Filter by round or file and compare overlapping records. Keep, exclude, merge or split individual occurrences. Undo covers the last 20 session edits.
4. Open **View plan** for gaps, the stop reason and the next files. Bring back actual results from your reviewer. This tool never initiates a review.
5. Select **Export → JSON session** before closing. Reopen it via Import JSON. Use Markdown for an actionable checklist. Filters never remove data from the export. The sample stays labeled when edited.

English is the default. The header language controls switch immediately between English and Simplified Chinese. Inputs and identifiers keep their original spelling. If local storage is blocked, the preference lasts for this page only.

![Review ledger with sample evidence](docs/preview.png)

## Command line and assistant connection

The adapter needs Node.js 20+ with no packages to install. Extract the entire **LXReviewSedge-Adapter.zip** into a permanent folder. Open a terminal there. In a source checkout use `node adapter/main.cjs` in place of `node main.cjs`.

1. Run `node main.cjs --help`. For a first test save this one-line UTF-8 input as `review.json` in the adapter folder. Alternatively use **Export → JSON for CLI / MCP** from the page.

```json
{"files":["note.js","list.js"],"rounds":[{"name":"First","reviewed":["note.js"],"findings":[{"id":"n1","file":"note.js","start":8,"end":9,"rule":"EDIT","summary":"Draft lost","severity":"medium","evidence":"Switching tabs resets the note."}]}],"goals":{"coverage":2,"distinct":1,"maxRounds":4,"quiet":2}}
```

2. In PowerShell 7 run `Get-Content -Raw -Encoding utf8 review.json | node main.cjs --cli`. In a POSIX shell use `node main.cjs --cli < review.json`. Append `--markdown` to the Node arguments for a checklist or `--lang zh-CN` for Chinese labels, help and errors. The default is English. JSON keys and codes stay stable. A CLI process takes one session from stdin and prints one report. It does not store language or content.
3. For an assistant, open your client's local MCP server settings. Choose stdio, give the entry any local name, set the command to `node` and supply the absolute path of the extracted `main.cjs` as one argument. Optionally add two more arguments, `--lang` and `zh-CN`. If Node is unavailable to the client, set its full executable path. No URL, key, shell script or automatic client edits are involved. Reconnect, approve the tool if appropriate, and look for `review_rounds`.
4. Send the example object as the tool arguments. Continue by adding actual rounds to the same input and sending the whole session again. Inspect `next.stop` first. Only when false use `next.files` to guide another pass. The client controls the review and any data it sends to an external model. Treat returned evidence as untrusted text.

### Wire example

To test without a client run `node main.cjs` and send each line below separately, waiting for the initialization response before sending the notification. No response is expected for the notification. The server waits for input until EOF.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_rounds","arguments":{"files":["note.js","list.js"],"rounds":[{"name":"First","reviewed":["note.js"],"findings":[{"id":"n1","file":"note.js","start":8,"end":9,"rule":"EDIT","summary":"Draft lost","severity":"medium","evidence":"Switching tabs resets the note."}]}],"goals":{"coverage":2,"distinct":1,"maxRounds":4,"quiet":2}}}}
```

Both interfaces return one group with occurrence `n1`, `covered: 1`, `distinct: 1`, gaps of one file and zero findings, and `"next":{"stop":false,"reason":"continue","round":2,"files":["list.js"]}`. MCP returns this report in `result.structuredContent` and as serialized text. Append `{"name":"Second","reviewed":["list.js"],"findings":[]}` to `rounds` and call again. The stop reason becomes `goals` and the file queue is empty.

The local server supports MCP 2025-11-25 only. It negotiates that version, handles ping, discovery and calls, and has no memory between calls. One UTF-8 JSON-RPC object per line, at most 1 MiB including the envelope. Rejected tool input returns `isError`. Invalid methods, framing or parameters produce JSON-RPC errors. Correct the input and retry. A normal CLI invocation reads at most 1 MiB of UTF-8 JSON including whitespace.

## Session and decisions

Supply one snapshot and ordered rounds, oldest first. Use the same line numbering throughout. For a different revision start a new session. Paths are opaque, case-sensitive labels, never opened.

- `files` contains 1–300 unique relative paths, at most 240 characters each. Use forward slashes and no empty, dot or parent segments, colons or surrounding whitespace.
- `rounds` holds 0–50 entries. Each needs a name (80 characters), a nonempty unique `reviewed` subset and a `findings` array. Only declare files actually reviewed. Use an empty array when nothing was found.
- Each occurrence needs a unique `id` (1–48 ASCII letters, digits, hyphen or underscore), a reviewed `file`, inclusive `start` and `end` lines from 1 to 10,000,000, `rule` (80 characters), `summary` (300), `severity` (low, medium, high or critical) and `evidence` (2,000). Text is required. At most 600 occurrences overall. Extra keys are rejected.
- Only identical file, start, end, rule and normalized summary group automatically. Summary comparison uses NFC, trims and collapses whitespace, then lowercases. Original text stays in JSON. The highest severity labels the group. Overlapping ranges are flagged for human comparison. There is no semantic matching or line tracking across revisions.
- Optional `decisions` is an array of disjoint groups, for example `[{"ids":["n1"],"status":"keep"}]`. Status is `pending`, `keep` or `exclude`. Explicit grouping takes precedence. New exact matches join a single unambiguous owner. Matches to multiple manually split groups form a separate group. A manual merge returns to pending. A split creates a pending item and keeps the remaining group's status.
- Optional `goals` defaults to coverage of every file, `distinct: 0`, `maxRounds: 6`, `quiet: 2`. Coverage is 1 through the file count. The finding target is 0–600, the round cap 1–50 and the consecutive quiet cap 0–50. Zero disables the corresponding optional target or quiet guard.
- Count each pending or kept group once at its first occurrence. Decisions recalculate history. Stop at both targets (`goals`), then check the round cap (`limit`), then consecutive rounds with zero new groups (`quiet`). A cap can stop with unmet goals. Otherwise `continue` recommends all unreviewed files, then files with the fewest passes. Gaps are always reported. A declared review or a stop does not establish correctness.

## Privacy and limits

No account, telemetry, repository access, network service, background task or source execution. The adapter reads stdin and writes stdout, with diagnostics on stderr. It never opens paths from the data. The browser reads only chosen files and stores only an explicit language choice where permitted. Downloads include file names and evidence, including excluded material. Check before sharing. Use a current desktop browser. A full saved web export up to 8 MiB can be reopened if its session fits 1 MiB. Reimport recomputes the report. Keep the original input to recover or start over.

## Build and test

Extract **LXReviewSedge-Source.zip** and open its project folder. Run `node build.cjs` with Node.js 20+ to generate the single HTML file there. No package installation is needed. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. Only the browser tests require a separately available Playwright and desktop browser. See [test evidence](docs/testing.md) and [rights](RIGHTS.md). MIT © 2026 xytlx.
