# LXTraceDahlia

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Follow concurrent MCP progress notifications by tool call and see when a requested update never arrives. Replay a local trace, then run a real stdio analysis to compare a request with a progress token against one without it.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Five synthetic call tracks in the offline monitor](docs/preview.png)

## Open the monitor

1. Double-click `LXTraceDahlia.html` in a desktop browser. It works offline without installation. From source, run `node build.cjs` once to generate the same file in the project root.
2. The five tracks are a synthetic sample. Choose **Replay** or move the slider to inspect one line at a time. Click a track for stages and a row for the original line. **Issues** locates long gaps, missing progress, duplicate or falling values and unmatched messages.
3. Choose **Add events**. Paste the lines below or open a UTF-8 JSONL file. **Analyze** replaces the sample. Later imports default to appending. Change the silence threshold as needed. **Export report** downloads JSON for all calls up to the slider position, regardless of the log filter. Keep the original file for replay.

```jsonl
{"jsonrpc":"2.0","ts":0,"id":7,"method":"tools/call","params":{"name":"catalog","_meta":{"progressToken":"a"}}}
{"jsonrpc":"2.0","ts":600,"method":"notifications/progress","params":{"progressToken":"a","progress":2,"total":2,"message":"Indexed"}}
{"jsonrpc":"2.0","ts":900,"id":7,"result":{"content":[]}}
```

The viewer stores only an explicit language choice locally, defaults to English and leaves trace content unchanged. It requests no additional permissions. Work stays in memory until the window closes or reloads. Time labels start at the first valid timestamp. Each segment shows the latest progress relative to the reported total. Stripes indicate an unavailable percentage. The chart follows notification order. Playback speed does not represent elapsed time.

## Local tool and command line

Use Node.js 20+ and extract the complete adapter ZIP. With a source checkout, open the `adapter` directory. Run these commands in PowerShell 7 with UTF-8 output. Use a new output filename to avoid overwriting any file.

```powershell
node main.cjs --help
Get-Content -Encoding utf8 example.jsonl | node main.cjs --analyze
Get-Content -Encoding utf8 example.jsonl | node main.cjs --follow --stall-ms 5000
node probe.cjs > trace.jsonl
```

On macOS or in a POSIX shell use `node main.cjs --analyze < example.jsonl` or `node main.cjs --follow < example.jsonl`. With `--follow` you can also paste one line at a time, pressing Enter after each. Close stdin to finish. The report includes `calls` and `events`. Follow mode emits a delta with the event, its matched call when available and stalled call line numbers. Use `--lang zh-CN` for Chinese help, errors and MCP messages. English is the default, including for unknown preferences. Set the option on your command or in your client to keep the choice. JSON keys, status codes and supplied text stay unchanged.

`probe.cjs` starts only the adjacent server using the same Node executable. It sends two concurrent requests with synthetic input, records the actual messages and receipt times after initialization, and exits nonzero on a mismatch. Open `trace.jsonl` in the offline viewer. Request 21 should have 12 increasing updates before completion. Request 22 omits the token and should have none. Timestamps reflect the run and may coincide.

## Connect an MCP client

1. In a client that supports local stdio servers, add an entry named `dahlia`. Use `node` as the command and the absolute path of the extracted `main.cjs` as its only argument. For Windows, forward slashes in a quoted drive path work. The example below uses a common configuration shape. Follow your client's field names and preserve other entries.
2. Start or reconnect the server. It must discover `analyze_progress`. Without a client, `node main.cjs` waits silently for newline-delimited JSON-RPC on stdin. Run `node adapter/main.cjs` from a source root.
3. Pass the contents of `example.jsonl` as the `jsonl` string. To request progress, the client must place `_meta.progressToken` in the outer request's `params`, outside `arguments`. A trace token inside the input does not request progress from this server.

```json
{"mcpServers":{"dahlia":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

For a reproducible protocol check, send one complete line per message. Wait for the initialization response before the second line. Use the last line as the tool request in an initialized session.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_progress","arguments":{"jsonl":"{\"jsonrpc\":\"2.0\",\"ts\":0,\"id\":7,\"method\":\"tools/call\",\"params\":{\"name\":\"catalog\",\"_meta\":{\"progressToken\":\"a\"}}}\n{\"jsonrpc\":\"2.0\",\"ts\":600,\"method\":\"notifications/progress\",\"params\":{\"progressToken\":\"a\",\"progress\":2,\"total\":2,\"message\":\"Indexed\"}}\n{\"jsonrpc\":\"2.0\",\"ts\":900,\"id\":7,\"result\":{\"content\":[]}}"},"_meta":{"progressToken":"demo"}}}
```

Expect three `notifications/progress` messages with token `demo`, progress 1, 2, 3 and total 3 before result 3. Parse `result.content[0].text` as JSON. The first call should have `status` equal to `complete`, `count` 1 and `elapsedMs` 900. Remove outer `_meta` and repeat with a fresh ID to get the same report without progress. Inspect client protocol logs as well as its UI. A fast call can finish between paints. The probe proves receipt by that local client alone.

### Boundaries

- Protocol 2025-11-25, also negotiates 2025-06-18 and 2025-03-26. No HTTP, network access, client configuration changes, credentials, file paths as tool input or third-party dependencies. The server reads stdin and writes protocol frames to stdout. Your host can log or transmit tool inputs and outputs. Use synthetic or redacted data.
- UTF-8 JSONL up to 512 KiB and 3,000 rows per trace. The combined request frame must fit 2 MiB. Up to eight active analyses, each with up to 32 batches. Each notification reports rows actually processed. String or safe integer tokens must be unique among active requests. Strings for IDs, tokens and tool names are limited to 256 UTF-16 units. Messages are limited to 1,024 units. Numeric progress and optional totals can be fractional.
- Optional `appendJsonl` adds rows to `jsonl` for that call. `throughLine` replays a prefix of the combined input starting at line 1. `stallMs` accepts integers from 1 to 86400000 and defaults to 10000. Calls retain no session history. Bad rows are marked in mixed input. Entirely invalid traces produce a tool error. Invalid parameters produce JSON-RPC errors.
- Analyze one session in capture order. A `tools/call` opens a call. A response or `notifications/cancelled` ends it. Cancellation here means cancellation was requested. A progress notification uses the last reported total if its own total is absent. Without a positive total there is no percentage. A final result is still required at 100%. No token differs from a requested update that never arrived. An absent update can also reflect an incomplete capture. Late messages after token reuse cannot be reliably disambiguated.
- Add `ts` or `timestamp` in nonnegative integer milliseconds or ISO date-time with a zone. Use one clock. Silence is measured against the largest valid event timestamp. Reversed times are flagged. Missing timestamps never trigger a wall-clock timer. A stall warns of a gap in the capture. It cannot determine whether the original tool stopped.
- Reports omit request arguments and result bodies but include tool names, IDs, tokens and stage messages. Inspect before sharing. The adapter does not modify the host UI or listen to other programs. Stop it by closing its input or removing the client's manual entry.

## Rebuild and test

Use Node 20+ in the extracted source root. No package install is needed to build or run the core and adapter tests. The optional desktop tests use a locally available Playwright and installed Chrome or Edge. See [testing notes](docs/testing.md) for details.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXTraceDahlia.html chrome
node tests/browser.cjs LXTraceDahlia.html msedge
```

MIT © 2026 xytlx.
