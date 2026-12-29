# LXEffortLinnet 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Choose a model and a supported reasoning level for each task before spending requests. Check every exclusion and compare policies against the same workload, entirely offline.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Offline sample showing four task recommendations](docs/preview.png)

## Open the workspace

1. Double-click **LXEffortLinnet.html** in a current desktop Chrome or Edge. The single file needs no server or setup. The sample models and numbers are fictional. Switch between English and 简体中文 at the top.
2. Select a task in the queue. Change complexity or input tokens. Open any numbered model row for the full checks. Try 999999 tokens on the sample to see a stop. Lower the count again to recover.
3. Choose **New setup**, then **Models → Add model** and **Add task** to enter your own data. Or import a setup file. Under **Models → Import models**, a models array or a setup can replace just the model table. Keep a backup before replacing work.
4. Use **Override selection** to pin a model and optionally an effort. **Compare rules** previews changes across the batch. Applying a policy retains one previous policy. To undo, load previous rules and apply again. Both policies use the current tasks and models.
5. **Save setup** downloads an editable JSON input. Reopen it with **Import JSON** or use it with the adapter. **Export routes** downloads the decisions, fallback, candidate checks and any comparison. The report is for review only. Save before closing the tab.

### How decisions work

The input object has `models` and `tasks` arrays and optional `rules` and `previousRules`. See [the smallest example](adapter/example.json). Check the model's actual capabilities before use.

| Field | Meaning |
| --- | --- |
| `models` | 1–24 entries with `name`, `available` boolean, `context` (positive input token limit), `quota` (remaining requests), `cost` (relative tier 1–9), `efforts` (nonempty subset of low, medium, high, xhigh). |
| `tasks` | 1–100 entries with `name`, `complexity` (1–5), `tokens` (input size), optional `units` (requests, default 1), optional `pin` with `model` and optional exact `effort`. |
| `tags` and `features` | Optional arrays on both. Every task value must be present on the model, case-sensitive. In the editor separate labels with commas. |
| `rules` | Optional `maxCost` (9), `reserve` (0), `priority` (cost) and `floors` (low, low, medium, high, xhigh in complexity order). `previousRules` accepts the same fields and enables comparison. |

Each name is unique within its table, 1–80 characters. Use up to 16 distinct labels per list of 1–32 characters each, without commas. Avoid control characters and surrounding spaces. Numeric limits are integers up to one billion unless narrower bounds apply. Tokens, quota and reserve can be zero. Unknown fields fail validation. Use UTF-8 JSON up to 1 MiB.

The engine filters by availability, labels, input limit, cost ceiling, quota ≥ units + reserve and minimum effort. For each candidate it chooses the lowest supported sufficient tier. Ranking uses lower cost, closer effort and more remaining requests, in that order. `fit` puts effort before cost. `quota` orders by remaining requests, cost, then effort. Table order breaks remaining ties. A pin cannot bypass checks. A missing or ineligible pin stops that task even if another model could fit. No automatic downgrade occurs.

The map shows up to five models. The list and JSON include every model. Each task uses the **same quota snapshot**. Summed recommendations may exceed it. Cost tiers are ordinal. No tokenizer, live prices, automatic task classifier, provider checks, billing, usage tracking or host switching are included.

## Use the adapter

Extract **LXEffortLinnet-Adapter.zip** completely. With Node.js 20 or later on your PATH, open a terminal in the extracted directory. In the source tree use the `adapter` directory. No packages or API keys are needed.

Run one job in PowerShell 7. Read the help with `node main.cjs --help`.

```powershell
Get-Content -Raw -Encoding utf8 example.json | node main.cjs route
```

In a POSIX shell use `node main.cjs route < example.json`. Replace `example.json` with your setup file. Pass `--lang zh-CN` for Chinese help, explanations and errors. English is the default, including for unknown locale values. CLI and MCP language is process-local. JSON keys, identifiers, effort codes and supplied strings remain unchanged. Invalid CLI input produces an error on stderr and exit code 2. A valid task with no match returns a stopped result and exit code 0.

### Connect a desktop assistant

1. Choose a local **stdio** server in a client that supports MCP 2025-11-25. Set the executable to `node` and the first argument to the absolute path of the extracted `main.cjs`. Supply each argument separately. If the client cannot find Node, use its absolute executable path.
2. For clients accepting `mcpServers`, replace the placeholder below. Use forward slashes or JSON-escaped backslashes. Keep existing entries. Other clients may use different settings.

```json
{
  "mcpServers": {
    "effort": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "en"]
    }
  }
}
```

3. Start the server from the client and check that `route_tasks` appears. It accepts the **contents** of a setup as arguments, including one task or a batch. A server started by hand with `node main.cjs` waits for protocol messages. Stop it with EOF or stop the client. Only the client can act on the recommendation. Check its privacy settings before sharing data with an assistant.

After initialization and the initialized notification, this one-line example calls the tool.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"route_tasks","arguments":{"models":[{"name":"Bench","context":8000,"quota":3,"available":true,"efforts":["medium","high"],"cost":2}],"tasks":[{"name":"Review","complexity":3,"tokens":2100}]}}}
```

Expected fields in `result.structuredContent.routes[0]` are `{"task":"Review","status":"routed","model":"Bench","effort":"medium"}`. The same report appears as JSON in text content. Set tokens to 8001 to get `stopped` and a null model. Errors in the input document use `isError`, protocol errors use JSON-RPC errors. UTF-8 messages use one line per frame, up to 1 MiB including the envelope. No paths are resolved from arguments.

## Privacy, source and tests

The workspace reads only files you choose and requests downloads. Only a manually selected language is remembered in browser storage when available. The service uses standard streams. No network, account, telemetry, client configuration edits or elevated privileges are required. Keep sensitive text out of task names and exports.

Extract **LXEffortLinnet-Source.zip**. From its project root run `node build.cjs` to regenerate the single HTML with built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs`. See [testing](docs/testing.md) for desktop checks and limitations. This is the first release. To remove it, close the tab, stop any adapter you started, remove your client entry and delete the extracted files. Keep exported backups separately.

MIT © 2026 xytlx.
