# LXLabelFieldfare adapter 0.1.1

Replay issue rules locally from a JSON batch and inspect the evidence for every move. This folder contains the full runtime and a synthetic example. The adapter makes no network calls, reads only standard input for work and stores no preferences. English is the default. Set the language for each run.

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

## 简体中文

需要 Node.js 20 或更高版本。完整解压后，在此文件夹运行 `node main.cjs --lang zh-CN --help`。在 PowerShell 7 中可用 `Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --run --lang zh-CN` 回放示例，预期 5 张移动、3 张存在争用或连续改写、1 张循环。日常使用可将示例换成网页导出的项目 JSON。助手接入时选 stdio，命令填 node，参数依次填 main.cjs 的绝对路径、--lang、zh-CN。使用 replay_board 工具传入完整参数对象。上方请求中 A、B 同分，A 先列出，议题 7 移至 Active。适配器仅处理传入数据，不联网、不修改看板，不持久保存语言。向助手提供数据前请确认客户端隐私策略。
