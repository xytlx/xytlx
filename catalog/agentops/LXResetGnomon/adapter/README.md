# LXResetGnomon Adapter 0.1.0

Calculate remaining quota windows or produce calendar text from a list you supply. [简体中文](README.zh-CN.md)

## CLI and MCP setup

Use Node.js 20 or newer. No package installation, account or API key is needed. Extract **LXResetGnomon-Adapter.zip** and open a terminal inside its folder. From a source checkout, open the `adapter` directory instead.

1. Run `node --version`, then `node main.cjs --help`. Add `--lang zh-CN` for Chinese. The default and fallback are English. This setting belongs to the current process.
2. Test the bundled example using the commands below. They use Node to supply the same UTF-8 input on Windows, macOS and other platforms.

```sh
node -e "process.stdout.write(JSON.stringify(require('./example.json')))" | node main.cjs schedule
node -e "process.stdout.write(JSON.stringify(require('./example.json')))" | node main.cjs calendar
```

3. In an MCP client supporting local **stdio**, add a server with command `node` and one argument containing the full path to the extracted `main.cjs`. If Node is unavailable to your client, use the full path to the Node executable. Keep `core.cjs` alongside `main.cjs`. For clients using the following settings format, replace the placeholder. Windows paths in JSON can use forward slashes. To request Chinese descriptions, errors and calendar labels, append `"--lang", "zh-CN"` to the arguments array. Machine keys and status codes are stable in either language.

```json
{
  "mcpServers": {
    "LXResetGnomon": {
      "command": "node",
      "args": ["<absolute-path-to-main.cjs>"]
    }
  }
}
```

4. Save and reconnect in the client. Check for `quota_schedule` and `quota_calendar`. The standalone command `node main.cjs` waits for protocol messages, with no startup banner. From the source root the equivalent is `node adapter/main.cjs`. The client handles initialization, including the initialized notification. Only MCP version 2025-11-25 is offered.
5. Ask your client to call the schedule tool with the contents of `example.json` as its arguments. Here is a complete call **after initialization**, on one line.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"quota_schedule","arguments":{"now":"2027-01-01T00:00Z","entries":[{"id":"credit-1","service":"Atlas","kind":"reset","startsAt":"2026-12-31T22:00Z","expiresAt":"2027-01-01 09:00+08:00"},{"id":"wait-2","service":"Northstar","kind":"recovery","recoverAt":"2027-01-01T00:30Z"}],"alarmMinutes":10}}}
```

Expect `structuredContent.rows` to list `wait-2` first with 1,800 seconds remaining and `credit-1` second with 3,600. The same result is available as JSON text. Change the tool name to `quota_calendar` to receive iCalendar text with `DTSTART:20270101T003000Z`, `DTSTART:20270101T010000Z` and ten-minute display alerts. Empty text means there are no future events. The fixed example is for checking conversions. Change dates before using a real calendar.

## Input and limits

Supply a single UTF-8 object for the CLI, or a single UTF-8 line per JSON-RPC message for MCP. The limit is 256 KiB per input or line. The adapter reads standard input only. It does not fetch URLs, read a named data file, install itself into a client, write a calendar or call a provider. A client may store or transmit what you give it. Use non-sensitive labels.

- `now` is required. It sets both the reference time and calendar timestamp. Use the current time for live reminders.
- `entries` holds at most 200 records. Each needs a stable, unique `id` (1–64 ASCII letters, digits, underscores or dashes), `service` and `kind`. A short `label` is optional. Text fields are single-line, nonblank and limited to 80 UTF-16 units.
- For `kind: "reset"`, omit any unknown `startsAt` or `expiresAt`. Optional `used` is a boolean. For `kind: "recovery"`, supply `recoverAt` if known. Extra fields and null dates are rejected.
- Use years 2000–2099. Accepted examples include `2027-01-01T00:00:00Z`, `2027-01-01 09:00+09:00` and `2027-01-01 09:00 Asia/Tokyo`. Whole seconds only, with optional .000. Use offsets up to ±14:00. Numeric offsets identify a single instant. Regional times require the host time-zone database. Nonexistent and repeated clock times are rejected. Resolve a repeated time with the correct numeric offset. Avoid abbreviations.
- An active credit has a known start at or before the baseline and a known expiry after it. Its remaining usable window excludes time before it opens. An incomplete window stays unknown, even when a known future boundary can be exported. A used credit contributes no events. The schedule sorts by the next future boundary and lists inactive entries last. Local times use the server host's zone.
- `alarmMinutes` is optional, 0–10080 whole minutes. Zero or omission disables alerts. Calendar output contains each known future opening, expiry and recovery in UTC. UIDs derive from the record ID and event type. Keep IDs distinct across lists. Imports are snapshots. Changes or deletions do not update existing calendar items. Clients can ignore alerts, especially those already in the past.
- Reuse a saved browser list by adding a top-level `now` and optional `alarmMinutes` to a copy of its JSON. Keep the original for the browser. Neither the adapter nor the page can discover hidden dates, spend a credit or resume a job.

[MIT License](LICENSE) · Copyright 2026 xytlx
