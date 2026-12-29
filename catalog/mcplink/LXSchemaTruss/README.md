# LXSchemaTruss 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find missing MCP tools, inspect changed schemas and see how a different description length or source order changes a simulated byte limit.

[简体中文](README.zh-CN.md) · [Tests](docs/testing.md) · [Rights](RIGHTS.md) · [MIT](LICENSE)

## Start offline

Double-click **LXSchemaTruss.html** in a current desktop browser. The page works as a standalone file. No installation, terminal, account, network or special browser permissions are needed.

1. The sample shows four sources. Select **Missing** to isolate the four tools absent from the visible snapshot. Select **Changed** and choose a row to inspect the old and new values.
2. Choose **Edit inventories → Start empty**. Give the source a name. Paste the complete server response on the left and the assistant list on the right, or choose **Open JSON** for each. For example, use `[{"name":"read"},{"name":"scan"}]` on the left and `["read"]` on the right. Use **Add source** for more servers. Replace all sample sources when importing your own work.
3. Choose **Compare tools**. If there is an error, correct the highlighted input and try again. **Cancel** keeps the previous comparison. The editor works on a draft and never overwrites your files.
4. Change **Byte limit**, **Keep description** or the source arrows. **Reset** returns to the original order, default limit and full descriptions. The measured differences remain separate from the simulation.
5. **Export report** downloads a JSON file with the full report under `report`, a sample flag and a localized legend, regardless of the current filter. Keep your source files separately. Only the explicit language preference is stored locally, when available. English is the default. Use the header buttons to switch languages.

![Example comparison with a schema change](docs/preview.png)

## CLI and local MCP server

Extract **LXSchemaTruss-Adapter.zip**. Open a terminal in the extracted folder. Use Node.js 20 or later. No install step or package dependencies are required. In the source tree, enter `adapter` first or launch the server with `node adapter/main.cjs`.

Run `node main.cjs --help`. To test in PowerShell, pipe one UTF-8 JSON document to the CLI.

```powershell
'{"sources":[{"name":"lab","reported":[{"name":"read","inputSchema":{"type":"object"}},{"name":"scan","inputSchema":{"type":"object"}}],"visible":["read"]}],"budget":47}' | node main.cjs --audit
```

Use `node main.cjs --lang zh-CN --audit` for Chinese diagnostics. The command accepts standard input only. It prints one report on stdout or a diagnostic on stderr and exits with code 2 for invalid input. Output keys and status codes stay stable across languages.

### Connect an assistant

1. In a client that supports local stdio servers, add a server named `LXSchemaTruss`. Use command `node` or the full path to your Node executable.
2. Supply the absolute path to the extracted `main.cjs` as a single argument. For Simplified Chinese tool descriptions and errors append two separate arguments, `--lang` and `zh-CN`. Omit `--audit`. Leave secrets and network settings empty.
3. Start or reconnect the server in the client. Check that `audit_visibility` appears. Call it with the JSON document above. You supply the two snapshots. The server cannot discover other servers or see the host's internal inventory.
4. For a terminal check, run `node main.cjs`. A silent prompt is normal. Send these lines in order, waiting for the initialize response before the notification. End stdin to stop.

```
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"audit_visibility","arguments":{"sources":[{"name":"lab","reported":[{"name":"read","inputSchema":{"type":"object"}},{"name":"scan","inputSchema":{"type":"object"}}],"visible":["read"]}],"budget":47}}}
```

The tool returns a JSON text block and identical `structuredContent`. Each definition occupies 47 B, totaling 94 B. The report has `summary.fit = 1`, `summary.missing = 1`, `firstOver.name = "scan"` and `cause = null`. The name-only entry for `read` is present with `status = "unknown"` for schema comparison. Malformed messages return JSON-RPC errors. Invalid inventories return `isError: true`. Fix the input and retry in the same session. Protocol support targets MCP 2025-11-25 via stdio, one UTF-8 message per line. No HTTP server or client auto-configuration is included.

## Inputs and interpretation

- Supply 1–32 objects in `sources`. Each has a unique `name`, `reported` and `visible`. Each side accepts an array, an object with `tools`, or a response with `result.tools`. Merge pages first. A non-null `nextCursor` is rejected. Use `[]` for a known empty list. A missing or incomplete snapshot cannot establish a tool's absence.
- Reported entries are objects with a nonblank `name`. Visible entries can also be name strings. Names are case-sensitive, up to 128 UTF-16 units, without ASCII controls. Optional descriptions must be strings and supplied input/output schemas must be objects. JSON object keys must be unique. Use finite numbers and safe integers. This tool does not validate full JSON Schema semantics.
- Each side supports up to 2,000 entries across sources. The compact request is limited to 1 MiB. CLI input and each complete MCP line (including its envelope) also have a 1 MiB limit. The page reserves room for simulation settings. Maximum JSON nesting depth is 48 including wrappers. Split larger inputs and interpret each run separately.
- Pair by exact source and name, then by occurrence within the source. Treat duplicates as ambiguous. Reused names across sources stay separate. A missing input schema on either side leaves the comparison unverified. Otherwise compare `inputSchema` and `outputSchema` structurally, ignoring object key order but respecting array order. Up to 12 changed JSON Pointer paths are listed per pair. Description differences are separate. No alias resolution, permissions test or live tool invocation is performed.
- `bytes` counts each original reported object after compact JavaScript JSON serialization, encoded in UTF-8. No list delimiters, response wrapper, host instructions or token estimates are included. `keep` is optional, from 0 to 1,048,576 Unicode code points of the top-level description only. Null keeps all. Zero retains the field with an empty string. `order` lists every source once, defaulting to input order. Tools keep their order within a source.
- `budget` defaults to 64,000 B for user data, adjustable from 0 through 1,000,000,000. The sample uses 3,200 B. These are experimental settings. A tool fits if its simulated cumulative `end` is within the limit. Later entries keep accumulating even after overflow. `start` is the prior byte total. The page shows one-based inclusive ranges. Assistant-only entries consume no budget. Client policies and causes of omissions remain unknown.

## Privacy

Use only inventories you are authorized to inspect. The program reads explicit input, performs no network requests and never executes supplied tools. It does not write client settings or log input. Reports include source names, tool names and changed paths. Review them before sharing. A host assistant may handle requests under its own data policies. For local-only work, use the page or CLI directly.

## Build and test

Extract **LXSchemaTruss-Source.zip**. From its top folder, `node build.cjs` rebuilds the standalone HTML from the local UI, icon and shared engine. Run `node --test tests/core.cjs tests/adapter.cjs`. Browser checks and platform coverage are in [docs/testing.md](docs/testing.md). To remove the program, disconnect any client entry you created and remove the local copies. To roll back, open a retained copy and point the client to its matching adapter.
