# LXModelStarwort 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare model weights, cache growth and concurrent sessions against the memory you can spare before you download a model. See the shortfall or remaining space for each scenario and how far you can extend the context.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [License](LICENSE)

## Start offline

1. **Double-click LXModelStarwort.html** in a current desktop Chrome or Edge. No installation or local server is needed. Start with the three fictional examples. Move the context slider, type an exact token count or adjust parallel sessions.
2. Click **New scenario** for your own numbers. The first new scenario replaces untouched examples. If you already edited them, they stay in the list. To make a comparable alternative, click **Duplicate**, rename it and change one input. Click a row to inspect it. The trash button asks before removal.
3. Enter the available space **before** this workload, fixed overhead and a reserve to protect. Use 0 for an intentionally excluded cost. Choose the input methods below. **Show calculations** reveals the math. A missing or invalid value blocks export. Complete or remove the affected scenario to continue.
4. **Export JSON** saves inputs, source labels, results and assumptions to your downloads. **Import** accepts this report or a cases object up to 512 KiB. It recalculates results and asks before replacing the list. Cancel to keep your work. Export before closing or reloading. To roll back, keep a copy of the previous file and report.

![Memory planner with three synthetic scenarios](docs/preview.png)

## Assumptions and privacy

1 GiB means 1,073,741,824 bytes. 1 GB means 1,000,000,000 bytes. Switching units reinterprets size fields, so enter values in the unit you select. Explicit bytes stay in bytes. One shared copy of weights plus cache for equally long independent sessions plus fixed cost determines estimated usage. The reserve is protected space. In split mode the comparison bar uses the pool with the smallest signed balance.

This calculation cannot guarantee hardware compatibility, speed or actual peak memory. It excludes unspecified buffers, nonlinear cache policies, cache sharing, offload duplication, model context limits and other processes. It does not scan devices, inspect models or choose an architecture.

English is the initial and fallback language. Only English and Simplified Chinese are offered. The page remembers an explicit language choice in local browser storage where available. It holds work in memory, reads only JSON you choose and downloads only on request. No account, telemetry, network access or special permissions. Report keys, enum values and user data stay unchanged across languages. Explanations use the selected language. CLI and MCP default to English on each run.

## Optional CLI and assistant connection

Use Node.js 20 or later with no package installation. Extract **LXModelStarwort-Adapter.zip** into a folder, keep all files together and open a terminal in it. In the source archive the equivalent folder is `adapter/`.

```powershell
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --schema
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare --lang zh-CN
```

On macOS or a POSIX shell use `node main.cjs compare < example.json`. Edit a copy of the example to change the numbers. Input is one UTF-8 JSON object on standard input. An error exits with status 2. Keep the top-level `cases` property alone when reusing a browser report. The browser accepts the same input format.

```json
{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}
```

For Lake, one copy of 4 GiB weights plus 1 GiB cache and 1 GiB fixed overhead uses 6 GiB. A 1 GiB reserve brings planned memory to 7 GiB. Check `results[0]` for `remainingBytes = 1073741824`, `maxContext = 8192`, `status = "within"`. Changing context to 8193 produces a shortage of 262144 bytes.

### Connect manually

1. In a client supporting local MCP stdio servers, add a server with command `node` and an absolute path to the extracted `main.cjs` as its first argument. Choose the Node executable explicitly if it is outside the client's PATH. A client with a JSON settings file may support the following format. Replace the example path, using forward slashes on Windows. Omit the last two arguments for English.
2. Save and reconnect through your client. Check that `compare_memory` appears. Ask it to compare the supplied `cases` object. Confirm the numbers above. The client launches the process. No listener, background installation or automatic client changes are involved.
3. For a direct protocol check run `node main.cjs` and send the four lines below in order, waiting for initialization before sending the notification. A quiet terminal before input is expected. The response to id 3 contains `result.structuredContent.results` and the same JSON in text. Close stdin to stop.

```json
{
  "mcpServers": {
    "LXModelStarwort": {
      "command": "node",
      "args": [
        "/absolute/path/to/main.cjs",
        "--lang",
        "zh-CN"
      ]
    }
  }
}
```

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_memory","arguments":{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}}}
```

The adapter speaks [MCP 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), including ping. Unsupported versions receive the supported version for the client to accept or decline. Each input line, or the entire CLI batch, is limited to 65,536 bytes. Invalid tool values return `isError`. Malformed messages return JSON-RPC errors. The tool does no networking, probing, file input, logging or configuration. A connected client may forward inputs and results under its own settings. Avoid private data.

### Input and result reference

- 1–32 cases, each with a 1–64 character single-line name and all fields shown. Use JSON numbers, no separators. `unit` is GiB or GB. `budget` is positive available capacity. `fixed` and `reserve` are nonnegative, in that unit. Each is at most 1,000,000 units.
- `mode` is `gpu`, `cpu`, `unified` or `split`. For split use the main budget for the GPU and add `"cpu":{"budget":12,"fixed":1,"reserve":2,"weightPercent":40,"cachePercent":25}`. The remaining shares go to the GPU. Percentages are 0–100.
- Choose one weight input from `{"bytes":4294967296}`, `{"size":4}` in the selected unit, or `{"parameters":8000000000,"bits":4.5}` (total count × effective bit width ÷ 8). Bits range from 0.01 to 128. Byte counts and parameter counts are positive safe integers.
- For cache use a positive `bytesPerToken` or `{"measuredBytes":1073741824,"tokens":4096,"sessions":2}`. Divide measured total **cache alone** by measured tokens per session and session count. Use a representative measurement for the chosen model and runtime.
- `context` and measured `tokens` are integers from 1 to 2,147,483,647. `sessions` is 1–4096. Set `uncertainty` to 0–99 percent. It scales weights and cache together, leaving fixed costs and reserve unchanged. These are sensitivity bounds, with no probability attached.
- `pools` gives nominal, low-cost and high-cost breakdowns in bytes. `usedBytes` excludes reserve. `plannedBytes` includes it. `remainingBytes` is signed. `shortfallBytes` is the positive deficit or zero. The minimum balance across pools drives the summary. Per-session maximum is the smallest pool ceiling, floored after dividing capacity left after weights, fixed costs and reserve by cache growth per session times session count. A pool without cache growth contributes the input ceiling if fixed obligations fit. Zero means no positive context fits.
- `maxContextLow` uses the high-cost bound. `maxContextHigh` uses the low-cost bound. Status codes are `within` (the upper cost fits), `edge` (nominal balance zero and no deficit in range), `uncertain` (range reaches both sides of the limit), and `over` (deficit even at low cost). Use the byte fields for close calls. Displayed units are rounded. Calculations use decimal representations of parsed JavaScript numbers. Avoid extra digits beyond their precision.

## Source and verification

Extract **LXModelStarwort-Source.zip** and open its single folder. Run `node build.cjs` to rebuild the standalone page from the shared core, icon, license and web files. Run `node --test tests/core.cjs tests/adapter.cjs` to check arithmetic and subprocess behavior. Both commands need only Node.js 20+. The separate [browser tests](docs/testing.md) need Playwright and a desktop browser.

Distributed under the MIT license. See [RIGHTS.md](RIGHTS.md) for scope and compatibility.
