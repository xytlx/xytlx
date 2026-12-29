# LXCommentLacuna

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Edit a single assistant setting while keeping comments, line endings and layout. Save a separate strict JSON copy for tools that cannot read comments. [简体中文](README.zh-CN.md)

![Offline editor with a synthetic configuration](docs/preview.png)

## Double-click to start

1. Open **LXCommentLacuna.html** in a recent desktop Chrome or Edge. No server, installation or account is needed. The first screen uses a synthetic example. Try selecting `timeout`, entering `90` and pressing Enter.
2. Use **Open file** for your UTF-8 copy or edit the source directly. Select a path in the sidebar or enter it and press Enter. Type a JSON scalar such as `"fast"`, `false`, `42` or `null`. **Apply change** only replaces that value. **Undo edit** restores the last path edit until you type in the source. Discard or apply pending values before exporting.
3. **Save JSONC** downloads the current source as an edited copy, even for an unfinished draft. **Save JSON** downloads the validated result with two-space indentation, LF, no BOM, comments or trailing commas. Check browser downloads and keep the source copy. Saving strict JSON alone does not preserve the comments.

The divider accepts dragging, arrow keys and double-click to reset. The key list shows the first 200 matches. Filter to narrow the results. Large inputs switch to plain text. A syntax error clears the preview. Use **Go to error** to repair the source.

## Privacy and limits

The page runs offline. Only the explicitly selected language is stored locally when supported. English is the first-run and fallback language. A browser can restrict storage or clipboard access for local files. Copy falls back to a manual selection. Use file input and **Save JSONC** for exact line endings. Pasting can normalize them. Files are selected explicitly and never overwritten by the app. Nothing auto-saves your document.

JSONC here means JSON plus `//` and non-nesting `/* … */` comments, optional trailing commas and an optional initial BOM. Quoted keys are required. Duplicate keys after decoding, unpaired surrogates, unterminated comments and numbers outside the finite JavaScript range are rejected. Numbers including large integers retain their original spelling. Downstream readers may round them.

The text and edited result are each limited to 262,144 UTF-16 code units, 64 levels below the root and 10,000 values including containers. A path can contain up to 4,096 units. Use `$.agent.timeout`, `$.tools[0]`, `$["a.b"]`, `$["中文"]` or `$` for a root scalar. Array indexes start at zero. Direct path edits only replace existing scalars. No schema checks or preference migration.

## Optional MCP service

Extract **LXCommentLacuna-Adapter.zip** and keep the files together. Install nothing from the archive. In your MCP client's local stdio settings, choose `node` as the command, then supply the absolute path to the extracted `main.cjs` as one argument. Node.js 20+ must be on the client's PATH. For Chinese help, descriptions and errors, add `--lang` and `zh-CN` as two more arguments. English is the default. The adapter has no preference file.

Run `node main.cjs --help` in the extracted directory for a summary. With no flags, `node main.cjs` waits for newline-delimited JSON-RPC on stdin. It only replies on stdout. No prompts, network, configuration discovery, subprocesses or file operations on your data. The client decides what it sends to a model. Avoid passing secrets.

- Use `jsonc_convert` with a single string argument `text` to receive `json` and `comments`.
- Use `jsonc_edit` with three strings, `text`, `path` and `replacement`. The last one is the exact JSON token, including quotes for strings. It cannot include surrounding whitespace, comments or containers.
- The reply includes a JSON text block and matching `structuredContent`. The change spans zero-based UTF-16 offsets in the original, start inclusive, end exclusive. Errors in configuration text return `isError`. A bad request shape returns a protocol error. Each request stands alone.

### Reproducible exchange

Send each line with LF, waiting for the initialize response before continuing. The client must support the returned protocol version `2025-11-25`. The server also handles `ping` and `tools/list`. The frame limit is 2 MiB.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"jsonc_edit","arguments":{"text":"{/* note */\"a.b\":[1,],}","path":"$[\"a.b\"][0]","replacement":"42"}}}
```

Expected `result.structuredContent` for request 2

```json
{"jsonc":"{/* note */\"a.b\":[42,],}","json":"{\n  \"a.b\": [\n    42\n  ]\n}","comments":1,"change":{"path":"$[\"a.b\"][0]","start":18,"end":19,"before":"1","after":"42"}}
```

## Source and verification

**LXCommentLacuna-Source.zip** includes source, tests and the single-file build. From its root use Node.js 20+ and `node adapter/main.cjs` for the service. The build and Node tests use built-ins only. Browser checks additionally need Playwright and the indicated installed browser. Substitute the actual absolute file path.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/LXCommentLacuna.html" chrome
node tests/browser.cjs "/absolute/path/LXCommentLacuna.html" msedge
```

Version 0.1.1 is the first release. Compare each file with **SHA256SUMS.txt**. To roll back an edit, keep your original file and switch back to that copy. Removing the optional adapter entry in your client disconnects it. See [test evidence](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).
