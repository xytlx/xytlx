# LXTurnChronicle 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find where a conversation paused, revisit a day boundary and export a time interval without losing folded edits. The standalone reader works offline. An optional local MCP server answers the same time questions for an assistant.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [MIT](LICENSE)

![Offline conversation reader with a fictional trail map discussion](docs/preview.png)

## Read a conversation

1. Double-click **LXTurnChronicle.html** in a current desktop Edge or Chrome browser. The 48-message Atlas discussion is fictional. Click a purple peak to try it.
2. Choose **Open file** and select one UTF-8 JSON or JSONL conversation. No installation, account or server is needed. The app starts in English. Use **简体中文** to switch. Only your explicit language preference is saved locally when the browser allows it.
3. Use **Time markers** to adjust the pause threshold (default 5 minutes) and follow pauses, reversals or day changes. Select the chart and use the arrow keys to step through messages. Use the time zone menu to change how instants are displayed. Hover over a timestamp to see its offset and original value.
4. **Jump to time** finds the earliest comparable message at or after the target. Use an ISO time with an offset, such as `2026-04-02T14:30:00+08:00`. **Export range** includes both endpoints. Select a message time first to use it as a boundary with one click. Check the count and choose **Save JSON**. Find the file in your browser downloads.

Closing a real conversation or replacing it asks for confirmation. Reloading or closing the tab discards it. The original file stays unchanged. Exports contain complete selected message objects, including metadata and folded content. Inspect them before sharing.

## Input and time semantics

```json
[
  {"role":"user","timestamp":"2026-04-02T23:56:00Z","content":"Map"},
  {"role":"assistant","timestamp":"2026-04-03T00:04:00Z","content":"Ready"}
]
```

- Supply an array, an object containing `messages`, a single message, or one message object per line. Generic records have `role` and `content` or `text`. Claude Code JSONL support covers user and assistant entries with `type`, `timestamp` and `message.content` strings or typed blocks. Edit comparisons show old and new lines. Tool results remain data. The reader follows the supplied stream without reconstructing branches.
- Use ISO timestamps with Z or a numeric offset (precision through milliseconds), or 10-digit Unix seconds / 13-digit Unix milliseconds as numbers. Time aliases include `time` and `created_at`. Use strings for large integer identifiers. Unsupported records are counted and skipped. Metadata outside selected records and source whitespace are omitted from the JSON array export.
- File limits are 8 MiB, 30,000 records, 60,000 parts and 48 nesting levels. Invalid JSON aborts the import. Missing, invalid or unzoned times stay visible and break interval comparisons. Timed selections exclude them. Negative intervals flag reversals. Named zones apply daylight saving rules at each instant.
- The horizontal axis follows file order. Heights compress positive gaps using a power scale. Long series group neighboring turns and show their largest positive gap. Hover for a reading, or use the keyboard for individual turns. Short gap labels round down to the units shown. Adjacent timestamps cannot tell you work hours, tool duration or usage. There is no full-text search.

## Optional assistant connection

Extract **LXTurnChronicle-Adapter.zip**. In a local MCP client choose stdio, enter `node` as the command and the absolute path to `main.cjs` as one argument. Use Node.js 20 or newer. Append separate `--lang` and `zh-CN` arguments for Chinese descriptions and errors. The server starts in English on each launch unless the client passes a language. Protocol keys and message data stay the same. Remove the entry to stop using the adapter.

From source, run `node adapter/main.cjs`. In the extracted adapter folder run `node main.cjs`. Use `--help` for usage. The server waits silently for newline-delimited JSON-RPC. Send these lines in order, waiting for initialization before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"conversation_gaps","arguments":{"transcript":"[{\"role\":\"user\",\"timestamp\":\"2026-04-02T23:56:00Z\",\"content\":\"Map\"},{\"role\":\"assistant\",\"timestamp\":\"2026-04-03T00:04:00Z\",\"content\":\"Ready\"}]"}}}
```

Request 3 returns one item in `result.structuredContent.items` with `gapMs` equal to 480000 and `newDay` true. The same JSON is in the text result. Each tool needs a fresh inline `transcript` string. Optional `timeZone` is an IANA zone, default UTC.

| Tool | Result |
| --- | --- |
| `conversation_range` | Earliest and latest absolute times, local equivalents, timed, untimed and skipped counts |
| `conversation_gaps` | Consecutive positions, signed millisecond gaps or null, day changes and reasons |
| `conversation_slice` | Original message objects selected by required inclusive `from` and `to` ISO times |

Gaps and slices accept `offset` (default 0) and `limit` (1–500, default 100). Pass `nextOffset` back as `offset` until null. Limit the entire UTF-8 request line, including JSON escaping, to 8 MiB. The local process accepts no file path, scans no logs, runs no tool commands and makes no network requests. The client may store or forward input and results. Treat transcript text as untrusted.

## Build and verification

The source ZIP contains the reader, adapter, tests and documentation. In its top folder run `node build.cjs` to regenerate the HTML with Node built-ins. Run `node --test tests/core.cjs tests/adapter.cjs` for core and process tests. See [testing notes](docs/testing.md) for the optional desktop browser checks. For a portable upgrade, keep the previous files and open the new HTML or update the client entry. Restore the previous files to roll back. No transcript migration is required.
