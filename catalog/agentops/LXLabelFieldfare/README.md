# LXLabelFieldfare

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


See which issues would move, which rules would compete and where a chain would loop before changing a board. Replay the same event history with two rulesets, then export the evidence for review.

[简体中文](README.zh-CN.md) · MIT · 0.1.1

![Sample board and rule trace](docs/preview.png)

## Open the offline board

1. Double-click **LXLabelFieldfare.html** in a modern desktop browser. No server, account, token or Node installation is required. From source, run `node build.cjs` once to create the file.
2. Select **#142** on the sample board. The ready label triggers two rules with priority 80. R01 moves the issue to Active while R02 proposes Queue because the issue is blocked. Switch **Before / After** to inspect the original and final cards.
3. Open **Rules**, choose R02 and set its priority to 95. Choose **Apply & replay** and open **Compare**. Issue #142 now stays in Queue. The number of moved issues falls from 5 to 4. Expand **Compare steps** to inspect both chains. Use **Restore baseline** to revert the rules or **Set baseline** to accept the current rules for the next comparison.
4. Choose **Import** to paste or open a UTF-8 CSV history, JSON project or versioned rules file. **Edit current JSON** opens a copy. A history without rules reuses the current rules. A rules file keeps the current issues and events. Choose **Run replay** to return to all final cards.
5. Choose **Export** and download the project to resume later, the rules for reuse, or the report with per-issue advice and a safety checklist. Keep a separate project copy before replacing a baseline. A report is for inspection and cannot restore the workspace.

CSV is a browser input format. It requires this header and initial values on the first row of each issue. Use a vertical bar between labels. On later rows for an ID leave columns 2–5 blank. Quote commas and double embedded quotes. Use JSON for labels containing a vertical bar.

```csv
id,title,status,state,labels,type,value
73,Review release,Queue,open,docs|help,add,ready
73,,,,,move,Done
```

The page runs offline. It uses only explicitly chosen files, downloads and a local language preference. English is the first and fallback language. Switch to 简体中文 without changing the data. Browser settings can prevent preference storage. No automatic project save is made. Exports may contain private data.

## CLI and MCP

Use Node.js 20 or later. No package installation is needed. In the source tree, change into `adapter`. With **LXLabelFieldfare-Adapter.zip**, extract all files together and open a terminal in the extracted folder.

- Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`.
- In PowerShell 7, run `Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --run`. In a POSIX shell, run `node main.cjs --run < sample.json`. Replace the filename with an exported project to process your own data. Supply one complete JSON object on standard input. A report goes to standard output. Errors use standard error and a nonzero exit code.
- The included sample yields 9 issues, 5 moved, 3 with competing or successive writes and 1 loop. Counts overlap. The loop is also a rewrite.
- For assistant integration choose a local **stdio** server in your MCP client. Use command `node` and a single argument containing the absolute path of the extracted `main.cjs`. In the source tree the entry is `adapter/main.cjs`. If needed, append separate arguments `--lang` and `zh-CN`. Do not add `--run`. Start the server from the client and enable `replay_board`. Nothing is installed automatically.
- Ask the assistant to pass the JSON project as the tool arguments. The adapter accepts supplied data only, without file paths or credentials. The host may send prompts and results to an external service. Check its policy and redact private details first.

Manual protocol check: start `node main.cjs` in the extracted adapter folder, then send the following UTF-8 lines in order. Wait for initialization to return before sending the notification. The server waits silently for input and exits on EOF. Protocol **2025-11-25** is offered even if a different version is requested.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"replay_board","arguments":{"version":1,"issues":[{"id":"7","title":"Check docs","status":"Queue","state":"open","labels":[]}],"events":[{"id":"7","type":"add","value":"ready"}],"rules":[{"id":"A","priority":50,"on":{"type":"add","value":"ready"},"then":{"type":"move","value":"Active"}},{"id":"B","priority":50,"on":{"type":"add","value":"ready"},"then":{"type":"move","value":"Hold"}}]}}}
```

Responses have IDs 1, 2 and 3. In the third response, `result.structuredContent.summary` includes `"moved":1` and `"conflicts":1`. Rule A wins the tie. Card 7 ends in Active, and the second decision records `"result":"conflict","winner":"A"` (key order may differ). The text content carries the same JSON. Invalid batches return `isError`; malformed protocol messages produce JSON-RPC errors.

## Data contract

Use the project JSON in the last request's `arguments`, or see `sample.json` in the adapter. Machine keys, values and identifiers retain their spelling in both languages.

| Field | Meaning |
| --- | --- |
| version | Integer 1 |
| issues | 1–100 initial snapshots. Unique string id, title, status (column), state (open or closed), labels (0–32 unique strings). |
| events | 1–200 changes in input order. Each references an issue id. |
| rules | 0–50 rules. Each needs a unique string id, integer priority 0–999, on and then. Optional enabled defaults to true. |
| baseline | Optional second rules array, applied to the same history and limit. |
| limit | 1–32 matching rounds per external event, default 16. |

Events and actions use `type`. For `add` or `remove`, supply a label in `value`. For `move`, supply a column. For `close` or `reopen`, omit the value. In a rule, `on` matches a type and optional value. Omit the value to match any value of that type. `then` proposes one action. Optional `if` combines exact `has`, `lacks`, `status` and `state` conditions with AND. No expressions are run.

Each changed input is applied first. Matching rules read the resulting snapshot. Each fires at most once per round. Highest priority wins for each column field, issue state or individual label, with array order breaking ties. A winning no-op still blocks other writes to that field. All winning changes trigger the next round together. Repeated external values do not start a cascade. An unmatched external event differs from a cascade that simply settles. A repeated snapshot and ordered event batch stops a loop. A round cap stops a pending match. Later inputs use the last state, which can be provisional.

The report includes initial and final cards, external events, round decisions, overrides, equal-priority conflicts, duplicates, repeats, successive rewrites, suggestions and guards. Moved counts final column differences. Comparison flags trace changes even if final states agree.

Use single-line strings. IDs allow 40 characters, titles 160, labels and columns 80. Treat all input as case-sensitive. The input ceiling is 1 MiB per CLI batch or full MCP line, with at most 10,000 decisions per ruleset. Split larger inputs. This local model does not fetch issues, update a board, generate workflows or model platform scheduling, concurrent workers or permission checks. Review warnings before changing any real automation.

## Rebuild and test

From the source root run `node build.cjs`, `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. The build uses only Node built-ins. See [desktop tests and limits](docs/testing.md) and [rights](RIGHTS.md). Preserve older files and exports separately when replacing a build. No automatic upgrades or migrations are performed.
