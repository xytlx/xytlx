# LXResetGnomon

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Track individual AI quota credits, see when each expires in local time and take upcoming reminders into your calendar. You enter the dates. Everything runs locally.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Quota calendar with a synthetic list](docs/preview.png)

## Start with the offline page

1. Open **LXResetGnomon.html** in a current desktop Chrome or Edge browser by double-clicking it. No installation, terminal or server is needed. English is the initial language. Select 简体中文 or English at the top to change it.
2. Explore **Sample list** or start typing a service in **New entry**. Choose **Reset credit** for a single credit or **Recovery** for a rate limit. Use labels to tell several credits for the same service apart.
3. Check **Input time zone**. Select a date and time with the calendar icon or type a value such as `2027-01-05 09:00`. A zone or offset on a timestamp overrides the input zone. Leave unknown times blank. Click **Add to my list**. Your list stays separate from the sample.
4. Review the local time and the next 24 hours. The large clock prioritizes the next expiry. The list counts down to each entry's next event, which can be an opening. Amber highlights near-term expiries within six hours. The diamond, square and circle indicate expiry, opening and recovery. Choose **Expiry first** to prioritize live entries by expiry. **All** includes entries with missing dates. Select a row to inspect source times, edit, delete, mark used or reverse that mark.
5. **Save list** downloads editable JSON. Confirm that it arrived before closing the tab. **Import list** reopens that file after validation. You can cancel a replacement. Export a backup before replacing existing entries.
6. Choose **Export calendar**, inspect the list name and future times, optionally choose a lead time and download **.ics**. The preview covers all entries on the selected list regardless of filters. Open the file with your calendar, select the destination calendar, import it once and check the reminders.

The page only persists an explicit language preference if browser storage works. It keeps records in the open tab until you download them. It uses no network, credentials, account access or background notifications. The clock depends on your device. A recovery timestamp says when to check again. Provider availability can differ. Calendar applications control reminders and may synchronize files elsewhere. Never include keys or account details.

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

## Build and test

The source archive contains the complete page and separate editable files. Use Node 20+ in the source root. No external dependencies are needed to build or run the unit and process tests.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

For browser tests with Playwright see [testing](docs/testing.md). This first release uses the JSON entries format above. Keep your JSON backups when replacing the page. Reopen a previous page with its matching backup to roll back. Remove any imported reminders from the calendar separately.

[MIT License](LICENSE) · Copyright 2026 xytlx
