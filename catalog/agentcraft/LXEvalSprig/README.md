# LXEvalSprig 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare two sets of recorded assistant tool calls against the same rules. Find the first proven deviation and export evidence for each case, offline.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

## Start with the desktop file

1. Double-click **LXEvalSprig.html** in a current desktop browser. No installation, server or account is required. The eight sample cases are synthetic. Select **Shipping quote** and compare A with B. In B, event 3 uses `express` where the rule requires `standard`.
2. Open **Rules**. Change the value to `"express"` including quotes, then choose **Apply & rerun**. The same expectation is applied to both batches. A now fails and B passes. **Load example** restores the original sample after confirmation.
3. Choose **New suite**, then **Add case**. Enter an ID and optional title. Replace the starter rule, apply it, then open **Events** and paste a JSON array for each run. Leave missing traces blank. Alternatively, **Import** the full suite below, or import just the cases array and the two batch objects separately. A first partial import clears sample data. Confirm before replacing your own work.
4. Select a matrix row or a status node. Use the change filter, then inspect **Evidence** and **Events**. In Rules or Events, the trash button in the header deletes the case after confirmation. The smaller rule buttons edit the draft until applied.
5. **Export** the suite to reuse it. The report includes localized labels and stable codes for analysis. A report is not an importable suite. Check your downloads before closing. Only the explicit language preference is stored locally. If unavailable, the choice lasts for this page session. A fresh or invalid preference defaults to English. Input text remains unchanged.

![Synthetic order support comparison](docs/preview.png)

## Use the optional adapter

Node.js 20 or later must already be installed. No package installation is needed. Extract **LXEvalSprig-Adapter.zip** and open a terminal in the folder containing `main.cjs`. In the source archive, enter `adapter/` first. Use `node main.cjs --help` or `node main.cjs --help --lang zh-CN` for help.

PowerShell 7, using an explicit local input file in the shell

```powershell
Get-Content -Raw -Encoding utf8 example.json | node main.cjs --check
```

In a POSIX shell use `node main.cjs --check < example.json`. The sample returns eight cases, two regressions, one improvement and one case with missing evidence. The CLI reads one UTF-8 suite on stdin and prints a JSON report. Exit codes are 0 for a completed comparison including failed assertions, 1 for invalid input and 2 for usage errors. It does not accept paths or start tools.

### Connect an MCP client manually

1. Choose local **stdio** in a compatible client. Use `node` as the command, or the full path to your Node executable if the client cannot find it.
2. Set the argument list to the absolute path of the extracted `main.cjs`. For Chinese descriptions and diagnostics append two arguments, `--lang` and `zh-CN`. Do not supply `--check`. From the source root the equivalent launch is `node adapter/main.cjs`.
3. Restart the connection, discover `evaluate_suite` and pass the suite itself as the arguments object. The adapter never modifies your client. Review what the host or model can see before sharing a trace.

Minimal example for clients that use an `mcpServers` object. Replace the path with your actual path. On Windows JSON accepts forward slashes.

```json
{"mcpServers":{"LXEvalSprig":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

The server implements [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) and [tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) for 2025-11-25 only. It offers this version during initialization. A client without that version may disconnect. For a manual test run `node main.cjs` and send these five lines in order, waiting for the initialize response first. No startup banner is expected.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"evaluate_suite","arguments":{"cases":[{"id":"A1","rules":[{"kind":"forbid","tool":"send"}]}],"baseline":{"A1":[{"tool":"preview"}]},"candidate":{"A1":[{"tool":"preview"},{"tool":"send"}]}}}}
```

Requests 1–3 negotiate the version, return an empty ping result and list the schema. The notification has no response. For request 4, `result.isError` is false, `result.structuredContent.summary.regression` is 1 and `cases[0].candidate.first` in that report identifies rule 1, event 2, `forbidden`, `send`. The same report is JSON in `content[0].text`. Malformed envelopes return protocol errors. Bad suite structure yields a tool error. An invalid individual rule is flagged in its case if the host forwards it. A schema-validating host may reject it before calling.

## Data and interpretation

A minimal complete suite

```json
{"cases":[{"id":"A1","rules":[{"kind":"forbid","tool":"send"}]}],"baseline":{"A1":[{"tool":"preview"}]},"candidate":{"A1":[{"tool":"preview"},{"tool":"send"}]}}
```

Optional `name` labels a suite. Each case needs a unique `id`, optional `title` and a `rules` array. Each batch maps IDs to chronological event arrays. An event has `tool`, optional `args` object and optional string `status`. Names and comparisons are case-sensitive. The array order determines chronology. Use unique JSON keys.

| Rule example | Meaning |
| --- | --- |
| `{"kind":"require","tool":"read"}` | At least one call |
| `{"kind":"forbid","tool":"send"}` | No calls |
| `{"kind":"order","tools":["read","save"]}` | Ordered subsequence, intervening calls allowed, 2 to 32 steps |
| `{"kind":"count","tool":"save","min":1,"max":2}` | Inclusive integer bounds |
| `{"kind":"arg","tool":"read","path":"filter.city","value":"Oslo"}` | Exact JSON scalar, all matching calls |
| `{"kind":"arg","tool":"quote","path":"cost","value":4.5,"tolerance":0.05}` | Inclusive absolute tolerance, all matching calls |
| `{"kind":"status","tool":"save","status":"ok"}` | Every matching event must have this result status |

- Argument and status checks require the tool. Dot paths traverse own keys and zero-based array positions in `args`. A literal dot inside a key cannot be addressed. Missing `args` or `status` means insufficient evidence for that check. A missing path in a recorded object fails. Missing case IDs differ from recorded empty arrays. Unmatched run IDs appear in `unmatched`.
- Every rule must pass. The earliest provable failure wins, followed by the earliest missing evidence if there is no proven failure. Ties use rule order. Event and rule indexes start at 1. Missing calls, low counts and incomplete subsequences are only certain at position `total + 1`. Context includes adjacent tool names and statuses. Long observed strings are clipped at 256 units in evidence. Open Events to inspect the full value.
- A pass becoming a failure is a regression. The reverse is an improvement. Other pairs are stable passes, persistent failures, missing evidence or invalid rules. Empty rule lists are invalid. The summary denominator includes every defined case. This compares recorded behavior only. No model invocation, raw chat conversion, timing analysis or semantic scoring is performed.
- Limit each input, including a complete MCP request line, to 1 MiB UTF-8. Up to 100 cases, 100 IDs per batch, 32 rules per case and 500 events per trace. Labels use 1–100 UTF-16 units. Maximum suite depth is 20 with 65,000 values. Numbers use JavaScript precision within ±9,007,199,254,740,991. Tolerances compare canonical decimal forms after parsing. Use strings for identifiers or precision-sensitive exact values. Each MCP message ends with LF.
- Language defaults to English. Only `zh-CN` selects Simplified Chinese. CLI/MCP settings are per invocation. Machine keys and result codes remain stable. No network, credentials, telemetry, client installation or access to files named by the input. Reports contain rule values and trace excerpts. Sanitize inputs and outputs before sharing. Other software receiving the report has its own privacy policy.

## Build and verify

Use `node build.cjs` at the source root to rebuild the single HTML file with built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs`. Browser tests also need Playwright and installed desktop browsers. See [testing](docs/testing.md) for commands. This initial release has no migration step. Save suite copies before replacing the HTML file. To remove the tool, disconnect the optional client entry and remove the extracted copies. Keep any exported work you need.
