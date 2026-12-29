# LXRemarkWinnow

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find repeated JavaScript comments, compare them with nearby code and download a copy with only the lines you chose to remove. The offline page and the optional MCP adapter use the same review rules.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT license](LICENSE)

## Start in the browser

Double-click **LXRemarkWinnow.html** in a recent desktop browser. Try the included checkout example or choose **Open file** for UTF-8 JavaScript (.js, .mjs, .cjs). **Paste code** is for JavaScript snippets. Use a file when line endings matter because paste can normalize them.

1. Select a highlighted comment or use the arrows. Each note explains why a line was flagged. A lock indicates a guarded standalone comment.
2. Choose **Keep** or **Remove**. Review advances to a pending suggestion. Revisit any marked line to change a choice, or use **Undo**. Skipping a suggestion keeps it in the output.
3. Check **Changes** for crossed-out lines with their original line numbers. **Export copy** downloads a separate file such as `checkout.reviewed.js`. It is enabled after the first removal. No in-place edits. Close the page to discard the session.

Use Tab and Enter or press Alt with the left/right arrows, K (keep), R (remove) or Z (undo). Some desktop environments reserve these combinations. The first launch uses English. Select 简体中文 to switch immediately. Only an explicit language choice is stored locally. Invalid or unavailable storage falls back to English on restart.

![English review of the checkout example](docs/preview.png)

## What qualifies

- **Repeated comment** compares trimmed text after folding case, whitespace and a final period. The note shows the number of occurrences and one other line.
- **Restates code** compares the comment's words with an identifier on the next physical line, including camel case and underscores. Some simple English action forms such as “increment count” also require a matching operation.
- **Dense cluster** flags an eligible comment when at least three eligible comments fall in its seven-line window, centered on that line and clipped at file boundaries. The overall ruler counts all standalone `//` comments, including guarded ones, in up to 48 buckets. The current bucket is amber.

Only standalone `//` lines are eligible. Inline and block comments, strings and templates are excluded. Common license, documentation, task, directive and rationale markers protect the whole consecutive comment run. The scanner is conservative and is not a parser. Unknown file types and ambiguous contexts, including some slash expressions, open read-only. Use plain JavaScript, without JSX or TypeScript. Custom directives, languages and prose can defeat heuristics. Review the meaning and test the result yourself. The tool cannot determine authorship or change a model's behavior.

The input limit is 200,000 UTF-16 code units, 5,000 physical lines and 4,096 units per line. Use valid UTF-8 without NUL. Removing a line removes its own terminator. The file workflow retains a leading UTF-8 BOM, spacing and the exact terminators of retained lines. The page uses only selected files or pasted text, with no login, network calls, background service or stored code.

## Optional local MCP server

With Node.js 20+, extract **LXRemarkWinnow-Adapter.zip** and run `node main.cjs --demo`. To connect an assistant, add a local stdio server manually. Set the command to `node` and use the absolute path of the extracted `main.cjs` as a single argument. In the source tree the equivalent command is `node adapter/main.cjs`. The process waits for MCP input on stdin. Add `--lang zh-CN` for Chinese descriptions or `--help` for usage. The client controls launch preferences. Remove that entry to stop using the adapter.

Send one UTF-8 JSON-RPC message per line, up to 4 MiB. Wait for the initialize reply before sending the initialized notification. The tools accept source text, never a path. The adapter performs no file writes, shell commands or network requests. A separate client may log or transmit supplied text. Review its settings before sharing sensitive code.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_comments","arguments":{"language":"javascript","source":"// Load items\nloadItems();"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"trim_comments","arguments":{"language":"javascript","source":"// Load items\nloadItems();","selections":[{"line":1,"original":"// Load items"}]}}}
```

Parse the JSON in `result.content[0].text`. Request 3 suggests line 1 with signal `echo` and identifier `loadItems`. Request 4 returns `{"source":"loadItems();","removed":[1]}`. Pass the entire source again with explicitly approved, unique 1-based line numbers and each exact original line, including indentation and trailing spaces, excluding its ending and the file BOM. The server rechecks eligibility and rejects a mismatched batch. Empty selections return identical source. Use language `unknown` for read-only inspection.

## Build and test

Extract **LXRemarkWinnow-Source.zip** and work inside its versioned folder. Run `node build.cjs` to rebuild the single HTML file from the local sources. Run `node --test tests/core.cjs tests/adapter.cjs` without extra packages. The [browser tests](docs/testing.md) require an existing Playwright setup. No runtime packages are bundled or needed. Version 0.1.1 is the first local build. See [rights and compatibility](RIGHTS.md).
