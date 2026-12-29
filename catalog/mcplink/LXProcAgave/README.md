# LXProcAgave

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare two sanitized process snapshots to find MCP workers still visible after a session closes. Check each identity, its original host and its memory use before deciding what needs another observation.

[简体中文](README.zh-CN.md) · [Adapter](adapter/README.md) · [Test record](docs/testing.md) · [MIT](LICENSE)

![Synthetic session in LXProcAgave](docs/preview.png)

## Start with the offline app

1. Double-click **LXProcAgave.html** in a desktop browser. No installation, server, account or elevated permissions are needed. The first view contains a synthetic example. Use the top-right buttons to change language.
2. Select **Candidates**. Click a row to inspect its parent, time, tag, evidence and next check. **Show all** restores the list. Switch between **Process tree**, **Services** and **Tree totals**. Use the switch below the unfiltered tree to change the reference snapshot.
3. Choose **Import snapshots** for your data. Paste one object per side or choose two UTF-8 files. Set the earlier host PID, the closed session alias and exact tool names, separated by commas. Click **Compare**. If a field is rejected, correct the indicated side and row in place. **Edit scope** reopens the current pair.
4. **Export JSON** downloads the full comparison, including sanitized rows, evidence and a manual review list, regardless of filters. Review it for sensitive information before sharing. Your original files stay untouched.

In the built-in example two candidates account for 416 MiB after closure, while the total falls by 86 MiB. Some parents disappeared, so the review categories overlap. Do not add the categories.

## Prepare your own snapshots

Use an approved process monitor or a previously exported report. Record a sample just before ending the selected session. Wait for normal shutdown, then record another on the same machine, boot, clock, PID namespace and scope. Include the original host, the tools of interest, and intervening parents. A partial view can mimic exits and missing parents. Do not send a full diagnostics dump.

| Field | Windows source | POSIX environment |
| --- | --- | --- |
| captured | Recording time for the entire sample | Same recording time for all rows |
| pid, ppid | ProcessId, ParentProcessId | PID, PPID |
| started | CreationDate converted to ISO | Full process start date and time with known zone |
| name | Name, executable basename only | Short executable name only |
| rss, unit | WorkingSetSize in B | Resident set size and its documented unit, often KiB |
| project | Optional user-supplied alias | Same alias convention |

Read the column settings of your own source. In Windows reports, use working set bytes, avoiding private-only or peak values. For Linux-style process tables, use the full start time and the short name, excluding arguments. Convert local dates to ISO with the correct offset. If start time, unit or parent information is unavailable, obtain a fuller report. Do not fill unknown values with guesses. See [Windows process fields](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process) and [Linux process column definitions](https://man7.org/linux/man-pages/man1/ps.1.html).

Copy only the listed fields into the following JSON layout or a tab-separated table. Strip paths, commands, environment data, credentials, account names and machine identifiers first. Only mark workers you know belonged to the session. Use the same alias in both snapshots. Omit an unknown project. Never use PID 0 for a row. Use parent 0 for a known root.

**before.json**

```json
{
  "captured": "2026-05-01T12:05:00Z",
  "processes": [
    {
      "pid": 10,
      "ppid": 0,
      "started": "2026-05-01T12:00:00Z",
      "name": "host",
      "rss": 30,
      "unit": "MiB",
      "project": "bay"
    },
    {
      "pid": 21,
      "ppid": 10,
      "started": "2026-05-01T12:00:00Z",
      "name": "ink-mcp",
      "rss": 12,
      "unit": "MiB",
      "project": "bay"
    }
  ]
}
```

**after.json**

```json
{
  "captured": "2026-05-01T12:15:00Z",
  "processes": [
    {
      "pid": 21,
      "ppid": 10,
      "started": "2026-05-01T12:00:00Z",
      "name": "ink-mcp",
      "rss": 16,
      "unit": "MiB",
      "project": "bay"
    }
  ]
}
```

For this pair set **Host PID** to `10`, **Closed session** to `bay` and **Tool names** to `ink-mcp`. PID 21 persists and grows by 4 MiB. Its parent is absent. The total falls from 42 to 16 MiB. To supply an empty second capture use a JSON object with its time and an empty `processes` array.

Equivalent first snapshot in TSV, using literal tabs. Keep this header order. The final column is optional. Each row must repeat the same capture timestamp.

```text
captured	pid	ppid	started	name	rss	unit	project
2026-05-01T12:05:00Z	10	0	2026-05-01T12:00:00Z	host	30720	KiB	bay
2026-05-01T12:05:00Z	21	10	2026-05-01T12:00:00Z	ink-mcp	12288	KiB	bay
```

### Input rules and interpretation

- Each snapshot accepts up to 1,000 rows. The web limit is 1 MiB per input. CLI and MCP accept a maximum of 1 MiB per complete message including framing fields. The adapter takes JSON objects only.
- Use ISO date-time with seconds and `Z` or a numeric offset such as `+08:00`. Use no more than three fractional digits. Preserve the same time precision. Capture B must follow A. Rows require unique positive 32-bit PIDs and a nonnegative 32-bit parent PID. RSS must be an integer up to 4 TiB per process, expressed in B, KiB, MiB or GiB.
- Use 1–32 case-sensitive tool names. Names and tags begin with a letter, digit or underscore, max 64 characters. Additional spaces, combining marks and `._+@-` are supported. Avoid leading or trailing spaces. Extra fields are rejected.
- Identity is PID plus start instant. An absent identity is counted as ended. Reusing a PID counts as an exit and a new identity. Clock drift, low timestamp resolution, omitted processes, reboots and intentional sharing can confound interpretation. Parent cycles and parents born later than their children are cut for aggregation.
- A candidate needs a retained identity, an exact tool match, matching session tags and a coherent earlier chain to the selected host. Conflicting intermediate tags reduce confidence. An unmarked tool remains uncertain. The absence of a parent alone proves nothing. A common interpreter name cannot establish ownership.
- Total RSS includes every supplied process. Services group exact names across projects. Tree totals group by each snapshot's root identity, so reparenting shifts totals. Table bars share a scale across visible rows. Values in the UI are rounded MiB. JSON totals and deltas are in bytes. Shared pages can be counted more than once. Two observations cannot establish a leak, an exact amount of reclaimable memory or any file-access history.
- No real processes are enumerated, launched or stopped. There is no automatic cleanup or host repair. The page stores only an explicit language preference when browser storage permits. If unavailable, switching still works for this page. Save your report before closing. The page opens again with synthetic data. To remove the app, delete your copy and optionally clear its browser storage.

## Optional CLI and MCP

Extract **LXProcAgave-Adapter.zip** with its files together. Install nothing from the archive. Use an existing Node.js 20+ runtime. From the extracted folder (`adapter` in source), run the following in a terminal.

```text
node main.cjs --help
node main.cjs example | node main.cjs compare
node main.cjs example | node main.cjs compare --lang zh-CN
```

For your own pair, the input is the object under `params.arguments` below. See [stdin examples](adapter/README.md). CLI output is one report. The default `node main.cjs` instead waits for an MCP client via stdio. In the source root, run `node adapter/main.cjs`.

Add a local stdio server in a compatible client. Set command to `node`, with the full path to the extracted `main.cjs` as one argument. Replace the example path with your own. Windows paths may use forward slashes. If your client uses the following format, merge this entry into its server list without replacing other entries.

```json
{"mcpServers":{"LXProcAgave":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

Choose `--lang` and `zh-CN` as two extra arguments for Chinese tool text. Otherwise English is used each launch. No configuration is written. Verify that **compare_snapshots** is listed, then call it with the pair below. Clients may store or forward tool data. Check your client policy before connecting.

These MCP 2025-11-25 messages are one per line. Wait for initialization before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_snapshots","arguments":{"before":{"captured":"2026-05-01T12:05:00Z","processes":[{"pid":10,"ppid":0,"started":"2026-05-01T12:00:00Z","name":"host","rss":30,"unit":"MiB","project":"bay"},{"pid":21,"ppid":10,"started":"2026-05-01T12:00:00Z","name":"ink-mcp","rss":12,"unit":"MiB","project":"bay"}]},"after":{"captured":"2026-05-01T12:15:00Z","processes":[{"pid":21,"ppid":10,"started":"2026-05-01T12:00:00Z","name":"ink-mcp","rss":16,"unit":"MiB","project":"bay"}]},"host":10,"session":"bay","tools":["ink-mcp"]}}}
```

Expect `result.structuredContent.summary.candidates = 1`, `candidateBytes = 16777216` and `total.delta = -27262976`. A matching text response is provided for text clients. Invalid input yields an error without echoing its contents. Correct it and retry.

## Build and test from source

Extract **LXProcAgave-Source.zip**, enter the versioned folder and run the following. Building regenerates the standalone HTML using Node built-ins. Only the last two tests need Playwright and the respective installed browser. Supply the actual file path.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXProcAgave.html" msedge
node tests/browser.cjs "/absolute/path/to/LXProcAgave.html" chrome
```

The test script uses a new browser profile under your temporary directory. Optional `AXE_PATH` points to a local axe-core script. Optional `CAPTURE_DIR` writes three preview PNGs to an existing directory. See [testing](docs/testing.md) for coverage and limitations. Version 0.1.1 has no user database to migrate. Keep earlier copies separately for rollback.
