# LXPollAvocet

Find empty background polls, inspect their recorded token usage and compare fixed polling with capped backoff against known completion times. Everything runs locally. A single HTML file and an optional stdio MCP server share the same analysis code.

[简体中文](README.zh-CN.md) · [MCP setup and test](adapter/README.md) · [Testing](docs/testing.md)

![Polling timeline and strategy comparison](docs/preview.png)

## Open the workspace

1. Double-click **LXPollAvocet.html** in a recent desktop browser. No installation or server is needed. The first view contains a labeled synthetic trace. Select a timeline row for its requests.
2. Choose **Import log**. Paste JSON Lines, or use **Choose file** and **Replace draft** to load a UTF-8 file. Confirm with **Analyze log**. If input fails, edit the draft and retry. Cancel leaves the current report intact.
3. Edit the interval, multiplier, cap, token estimate and delay limit. Choose **Run simulation**. **Export report** downloads a JSON file with all tasks, identifiers, times, gaps, counted tokens, assumptions, both strategies, per-task estimates and any recommended parameters. Display filters do not truncate the export.

Use **English** or **简体中文** to switch in place. English is the default. Only an explicit language choice is stored locally when browser storage works. Alt+/ searches actions. Enter focuses a match and Esc returns to the previous control.

## Try a small trace

Copy the following lines into the import window. Their order is immaterial. A JSON array of the same objects also works.

```jsonl
{"task":"compile","type":"start","at":0}
{"task":"compile","type":"poll","at":2,"id":"a"}
{"task":"compile","type":"return","at":2.1,"id":"a","status":"empty","tokens":73}
{"task":"compile","type":"poll","at":4,"id":"b"}
{"task":"compile","type":"return","at":4.2,"id":"b","status":"empty"}
{"task":"compile","type":"gap","at":5,"until":8}
{"task":"compile","type":"complete","at":11}
{"task":"compile","type":"poll","at":12,"id":"c"}
{"task":"compile","type":"return","at":12.1,"id":"c","status":"done","tokens":90}
```

The two empty checks form one run. Recorded usage is 163 tokens, including 73 on empty polls. One empty check lacks usage. No extrapolation is added to either subtotal.

| Event | Additional fields | Meaning |
| --- | --- | --- |
| start | none | Actual start of a unique run |
| poll | id, optional tokens | One status check |
| return | id, status, optional tokens | empty, output, done or unknown |
| gap | until | Explicit missing time interval |
| complete | none | Known completion time from an independent record |

Use a distinct string task per run and a distinct string id per poll within the run. Both allow up to 100 UTF-16 code units. Use the same clock for all at and until values, in seconds from 0 to 4102444800 with millisecond precision. Supply only the fields shown. One event per line or one array. Limits are 1 MiB of UTF-8 text, 5,000 records, 200 tasks and 31 days per simulated run. Split larger traces by complete runs. The adapter accepts a maximum 2 MiB encoded request line.

For some Codex JSONL traces, the importer matches response_item function_call events named write_stdin with empty chars to function_call_output by call_id. It uses session_id as the task name and ISO timestamps with offsets. It recognizes English running-session and exit headers and an Output line. Unrecognized return content stays unknown. Other supported envelope records are skipped. A missing output event stays unmatched. Use separate traces for reused sessions. Native session usage, token-count headers, initial execution and return timestamps do not establish per-poll cost or actual completion. For simulations, supply start and complete events on the same clock using Unix seconds and the matching string task. Other formats require conversion.

## Interpret the results

- The timeline uses elapsed seconds from the first included event. The ledger uses input times. Each matched return classifies one request, ordered by request time then ID. An explicit gap, orphan return or non-empty outcome interrupts the empty run. Concurrent requests can overlap. Unknown counts are records of uncertainty, including unmatched endpoints, not a union of durations. Silence alone proves nothing.
- Provide **tokens** only when attributed to a single request, as a nonnegative integer up to one billion. A repeated equal value on both sides counts once. Conflicts and duplicates are rejected. Missing counts remain null. Counts do not imply money, plan quota or cache pricing.
- Only tasks with both start and complete participate in either simulation. A done return records discovery only. The first check follows the chosen wait, including for zero duration. Fixed waits repeat. Backoff multiplies each wait up to its cap. The first check at or after completion counts, even if exactly on time. No jitter, network cost, overlap or execution feedback is modeled. Estimated tokens equal checks times the chosen constant.
- Set fixed and initial waits to 2 seconds, multiplier to 2 and cap to 8. For the 11-second example, fixed uses 6 requests and detects 1 second late. Backoff checks at 2, 6 and 14 seconds and detects 3 seconds late. The recommendation filters both strategies by maximum delay, then minimizes requests and mean delay rounded to milliseconds. Exact ties favor fixed. If neither qualifies or no tasks qualify, no recommendation is exported. The comparison uses only the current settings and the supplied runs.

## Local MCP and privacy

Extract the adapter archive. With Node.js 22+ available, set a stdio client's command to `node` and its only argument to the absolute path of `main.cjs` in the extracted folder. Call `pollavocet_analyze` with the log text. The [adapter guide](adapter/README.md) includes a complete manual test. No npm install is needed.

The app requests no account, background access or network permissions. It never starts jobs, changes polling or scans local folders. The browser handles selected files, local language preference and downloads. An MCP host may store or transmit arguments and results. Use sanitized data, protect exported IDs, and keep sensitive traces outside a connected host. Close the page to discard its working state. See [testing](docs/testing.md) for build commands and platform limits.

MIT © 2026 xytlx. Independent software.
