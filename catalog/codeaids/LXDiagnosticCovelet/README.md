# LXDiagnosticCovelet 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Read a long TypeScript error as a tree. Choose one cause and copy just its path with optional source lines for an assistant. [简体中文](README.zh-CN.md)

## Start offline

1. Double-click **LXDiagnosticCovelet.html** in a desktop browser. The first view shows a built-in example. No server, Node.js or installation is needed for this view.
2. Choose **Paste diagnostics**. Paste compiler output or open a UTF-8 text file. Optionally attach the exact file label printed in the report and the complete source. Choose **Read diagnostics**.
3. Group by file or TS code, search and expand a branch. Choose a message, then **Preview excerpt**. Review the text, optionally exclude source, and copy or save. If clipboard access fails, use Ctrl+C or ⌘C on the selected text.

![Offline reader showing an example diagnostic](docs/preview.png)

**Original input** lets you inspect, save or revise the whole report. Matching duplicates share a row and a count. The footer counts all records. Related locations appear separately. The numbers below the source let you select ancestors. The example is synthetic.

## Input and privacy

Supports common `file(line,column): error TS…` and `file:line:column - error TS…` headers, ANSI colors, structured diagnostic objects and arrays. A JSON object can use `messageText` as text or a chain of `{messageText, code, category, next}`, plus `fileName` or `file.fileName`, `start`, `length` and `relatedInformation`. Provide a plain JSON projection, free of compiler object cycles. Example

```json
{"fileName":"a.ts","start":0,"length":3,"code":2322,"messageText":{"messageText":"Mismatch","next":[{"messageText":"Wrong unit"}]}}
```

Line and column start at 1. Offsets start at 0 in UTF-16 units. Ends are exclusive. For offsets, select the matching UTF-8 source file directly to preserve CRLF. Pasted text may have normalized line breaks. Only exact file labels match. The web excerpt includes up to four lines on either side of the start. If length is absent the highlight marks a point. Text hierarchy relies on indentation. Check unusual wrapping, localized output and missing information against the original. Unstructured text stays available. Invalid JSON is reported for correction.

No project scan, compilation, automatic repair, upload, file path access or client configuration. Only selected files are read. Only explicit language choices use browser storage. English is the fallback. Browser restrictions may prevent preference persistence. Save important results before closing. When using an assistant, review its own logging and network policies. Supplying data to an MCP client can disclose the complete input to that client.

## Local assistant and command line

Unzip **LXDiagnosticCovelet-Adapter.zip** together and keep the files in one directory. Use Node.js 20 or newer. No package install is needed. In a client supporting MCP stdio, add a server manually. Set the command to `node` and give the **absolute path to the extracted main.cjs** as a single argument. For Chinese descriptions, append two arguments, `--lang` and `zh-CN`. No server URL, credentials or background service are needed. With the source checkout use `node adapter/main.cjs`.

From the adapter directory run `node main.cjs` for stdio. It waits silently for newline-delimited UTF-8 JSON-RPC. Send these messages in order, one per line. Wait for initialization to complete before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"diagnostic_tree","arguments":{"input":"a.ts(2,1): error TS2322: Mismatch\n  Wrong unit\n    Expected miles\n  Unrelated"}}}
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"diagnostic_path","arguments":{"input":"a.ts(2,1): error TS2322: Mismatch\n  Wrong unit\n    Expected miles\n  Unrelated","id":"1.1.1","source":{"file":"a.ts","text":"// route\nsetMiles(km)"},"radius":0}}}
```

The server selects `2025-11-25`. The notification has no reply. Ping returns an empty object. The list names two tools. Request 4 returns the full input and location tree with IDs. Request 5 returns a path of **Mismatch → Wrong unit → Expected miles** and just line 2, `setMiles(km)`. It excludes the other branch. Both tools return text JSON and `structuredContent`. Calls are independent. Repeat the same input when using an ID. Stop by closing stdin.

For one-shot use, run the following commands from the adapter directory in a shell supporting input redirection (for example, cmd or bash). Supply your own UTF-8 file.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --tree < diagnostics.txt
node main.cjs --path 1.1 < diagnostics.txt
node main.cjs --path 1.1 --request < request.json
```

Example `request.json` for the last command

```json
{"input":"a.ts(1,1): error TS2322: Mismatch\n  Check distance","source":{"file":"a.ts","text":"setMiles(km)"},"radius":0}
```

The tree includes all diagnostics. A path returns only the chosen lineage and matching source lines. The optional integer radius is 0–8 and defaults to 2. Pass `--lang en` or `--lang zh-CN` for help, errors and tool descriptions. Data and JSON keys stay unchanged. The process stores no language preference.

## Limits and verification

Maximum input 262,144 UTF-16 units, 2,000 nodes, 48 levels. Source text up to 524,288 units. File labels up to 2,048 units. CLI input and each protocol line are limited to 2 MiB. Very long unbroken messages may require scrolling. Use smaller batches when needed.

From the source root, `node build.cjs` rebuilds the single HTML from web assets and the adapter core using built-ins. Run `node --test tests/core.cjs tests/adapter.cjs`. Browser test instructions and verified platforms are in [testing notes](docs/testing.md). The source ZIP includes tests. The adapter ZIP contains just the standalone Node.js tools and documentation. Verify each downloaded file against SHA256SUMS.txt.

MIT © 2026 xytlx. See [LICENSE](LICENSE) and [RIGHTS.md](RIGHTS.md).
