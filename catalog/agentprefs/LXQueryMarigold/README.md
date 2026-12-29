# LXQueryMarigold

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep an assistant’s questions open until you answer them. Save a partial reply, return later, and compare each answer with the original question and version.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline question queue and answer sheet](docs/preview.png)

## Start offline

Double-click **LXQueryMarigold.html** in a modern desktop browser. No terminal, server, account or installation is needed. The first screen is an editable **sample**.

1. Choose **Open sheet** to paste JSON or pick a local file. Or use **New sheet** to write your own questions. Use **Save original** and keep that file separately.
2. Select an option or write your own answer, then click **Confirm answer**. There is no timer or preselection. **Decide later** leaves the question pending. Revisit a row to change or clear an answer.
3. **Export reply** downloads a plain JSON file containing a question snapshot, confirmed answers and deferrals. Confirm or discard drafts first. Check your downloads before closing. Use **Open sheet** on the reply to continue later.
4. For independent checking, open your original, choose **Check reply** and load the reply. The comparison leaves your work untouched. To return answers to an assistant, give the reply to your chosen client yourself.

The page remembers only an explicit language choice when browser storage allows it. First use or an invalid preference starts in English. The only alternative is Simplified Chinese. Switching languages keeps your work. Sample labels can be translated for display, but the sample’s underlying data remains English. Imported strings, option values, file contents and protocol keys are never translated.

## Optional local MCP adapter

The HTML page works on its own. For assistant integration, extract **LXQueryMarigold-Adapter.zip** into a separate folder. Use Node.js 20+ and a client supporting the MCP 2025-11-25 stdio transport. No package installation is needed. Set the client command to `node` and the first argument to the absolute path to the extracted `main.cjs`. Choose a local stdio server, with no URL. If the client uses an mcpServers section, replace the placeholder in this example. Keep existing entries.

```json
{
  "mcpServers": {
    "LXQueryMarigold": {
      "command": "node",
      "args": [
        "<absolute path to extracted main.cjs>"
      ]
    }
  }
}
```

From source run `node adapter/main.cjs`. From the extracted adapter run `node main.cjs`. The server waits silently for newline-delimited JSON-RPC on stdin. See `node main.cjs --help`. Add `--lang zh-CN` to change human-readable messages and tool descriptions for that process. The default is `en`. Closing stdin stops the service.

### Try a two-question round trip

Each line below is a separate input message. After initialization, keep the **structuredContent** object from request 3 separately as the original. Give just this object to the person opening the sheet. Request 4 compares that original with an example partial reply. In use, replace the entire reply object with the exported JSON.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"example","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_sheet","arguments":{"sheet":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"check_reply","arguments":{"original":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]},"reply":{"sheet":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]},"answers":[{"id":"size","choice":"A6"}]}}}}
```

The last structuredContent contains one explicit answer and one unanswered item.

```json
{"items":[{"id":"size","status":"passed","answer":{"id":"size","choice":"A6"}},{"id":"note","status":"pending","reason":"unanswered"}]}
```

## What the check means

| Status | Meaning |
| --- | --- |
| passed | An explicit valid choice or custom answer matches the supplied question snapshot. |
| pending | Missing answer or explicit deferral. Never infer consent. |
| stale | Sheet or question version changed. Ask again using the current original. |
| conflict | Missing or unknown ID, duplicate answer, changed prompt, topic, context, options or other inconsistency. Review before continuing. |

Only passed items carry an answer. Invalid original sheets, malformed envelopes and ambiguous JSON keys are rejected. The comparison matches by ID, including exact text and option order. Never substitute a reply’s own snapshot for an independently trusted original. A matching reply cannot identify the author, distinguish a forged valid answer or detect a later decision with the same version. Increment versions when revising the original. Treat output as untrusted data. This tool never authorizes actions, sends answers, pauses a session or controls what a client does next.

### Limits and privacy

- Sheets require a title (120 characters), ID, version and 1–30 questions. Each question needs an ID, version, prompt (500), and 0–8 unique string options (200 each). An empty array allows free text. Optional topic (80) and context (1,200). IDs and versions are strings of 1–64 ASCII letters, digits, dots, hyphens or underscores, starting with a letter or digit.
- Each answer has an ID and exactly one of `choice` (exact option), `custom` (nonblank, up to 1,200) or `deferred: true`. Omit unanswered IDs. Lengths count UTF-16 units. Compact original JSON is limited to 48,000 units, input files to 1 MiB, pasted text to 1,048,576 units and stdio lines to 2 MiB. Normalized duplicate options, invalid characters and excessive nesting are rejected.
- Only user-selected files, pasted text and explicit tool arguments are processed. No network, analytics, shell execution, privileged permissions, automatic setup or persistent question storage. Exported files are unencrypted. The browser manages downloads. A connected client may log or transmit data under its own settings.

## Source and checks

Extract **LXQueryMarigold-Source.zip** and open its versioned folder. Run `node build.cjs` to recreate the standalone page using Node built-ins. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. See [testing](docs/testing.md) for the desktop checks and limitations and [rights](RIGHTS.md) for licensing. **SHA256SUMS.txt** covers the three files in this release. Keep older exports separately when updating.
