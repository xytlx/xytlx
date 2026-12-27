# LXEvalSprig 0.1.0 · CLI and MCP

Run recorded tool-call comparisons locally with the same evaluator as the desktop edition.

[简体中文](README.zh-CN.md) · [MIT](LICENSE)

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
