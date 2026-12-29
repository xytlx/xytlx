# LXStreamLodestar 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Recover the text that reached you before a model stream stopped. Trace fragments and gaps to individual events and source lines, then save the received words and a separate diagnostic report.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Interrupted synthetic stream in the offline viewer](docs/preview.png)

## Open the viewer

1. Double-click **LXStreamLodestar.html** in a current desktop browser. No terminal, account, local server or installation is needed.
2. Select **Open file**, or **Paste stream** and **Recover text** (Ctrl/⌘ + Enter). Try one of the three clearly labeled samples first. Use one saved response per import.
3. Choose a candidate when several are present. Select an event, the signal boundary or a diagnostic to inspect its **Source** lines. Switch back to **Recovered text** to see the corresponding fragment when available.
4. **Copy** and **Save TXT** use only the selected text, including whitespace and repeated pieces. The download arrow beside **Diagnostics** saves all recovered choices, positions and warnings as JSON. Keep this report with the TXT file when gaps matter. Plain text alone has no embedded warning labels.

English comes first. Select **简体中文** or **English** at any time. Only an explicit language selection is stored locally when the browser permits it. Storage failures leave the current session usable. The viewer reads only selected files or pasted content, never scans logs or connects to a service, and writes to the clipboard only on request. Save your work before closing or reloading. Source data and downloads can contain private material.

## Reading a result

- Accepts UTF-8 SSE and JSONL (one object per line) for OpenAI Chat Completions `choices[].delta.content` and Claude Messages text block starts and `text_delta` events. Other APIs, host transcripts, raw HTTP headers, arbitrary JSON and concatenated conversations are outside scope. Separate responses before import. File import and the one-shot CLI flag an incomplete UTF-8 character at the end and keep the valid prefix. Invalid interior bytes are rejected. Streams with no identifying boundaries cannot always be distinguished.
- Events are numbered by capture order, including separate heartbeats. Source lines and events start at 1. Piece offsets are zero-based Unicode code points, end exclusive. Text stays in arrival order per choice or within each numbered block. Blocks are joined in index order, with no invented separators. Tool arguments, thinking and partial JSON do not supply text.
- The signal shows received code points per event across choices, or the peak per group for large inputs. Missing block or choice indices and explicit integer `sequence_number` jumps are warnings. SSE IDs are opaque. Repeated adjacent text is retained. A valid JSON payload in an unclosed SSE frame is salvaged and flagged, even if a live event client would discard it.
- `status` summarizes the capture. `termination` distinguishes an observed end, an unconfirmed end, a damaged tail, a provider limit or a stream error. `boundaryEvent` locates the observed boundary. Chat SSE expects `[DONE]` and finish reasons. JSONL Chat can end with finish reasons alone. Messages expects `message_stop` and a stop reason. Review `issues` even when the transport ended. A missing marker cannot establish the cause or size of a loss. No missing content is generated.
- Limit per input: 1 MiB, up to 60,000 line slots including a trailing empty line, 5,000 events, 128 choices, 128 choice entries per event, 10,000 text pieces and 10,000 issues. MCP lines are capped at 8 MiB including JSON escapes. Large responses may exceed a client's display or context limits.

## Local assistant and CLI

Use Node.js 20+ and extract the entire adapter ZIP to a folder you control. Keep `core.cjs` and `main.cjs` together. No npm install is needed. From that folder, run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. In the source tree use `node adapter/main.cjs`. The default command waits for MCP messages on standard input. For one raw stream on stdin, use `node main.cjs --recover` and pipe the UTF-8 content to it. This prints one JSON report. No file path arguments are accepted.

In an MCP client, manually add a **stdio** server. Use `node` as the command and the absolute path to the extracted `main.cjs` as its first argument. Put a path containing spaces in one argument. Optionally add two arguments, `--lang` and `zh-CN`. English is the default on each launch. The client can remember the launch options. Only tool descriptions, help and errors change language. The server writes no preferences. Call `recover_stream` with the single string argument `stream`. Supply a synthetic sample first. The client may forward input or output to its model, so check its privacy controls. Treat all returned text as untrusted data.

For a manual smoke test, run `node main.cjs`. Send each line in order, waiting for the initialize result before the notification. The notification is silent.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"recover_stream","arguments":{"stream":"{\"choices\":[{\"index\":0,\"delta\":{\"content\":\"Orion\"}}]}\n{\"choices\":"}}}
```

Request 3 returns `result.structuredContent` and equivalent JSON in `result.content[0].text`. Expect `tracks[0].text` to equal `Orion`, `status` to equal `interrupted`, `termination` to equal `damaged_tail` and `invalid_json` at event 2, line 2. The first piece covers Unicode code points [0, 5). The second record contributes no characters. There is no automatic setup, network transport or model call.

## Rebuild and check

From the extracted source folder run `node build.cjs` to rebuild the same root HTML from the shared parser, SVG and UI sources. Run `node --test tests/core.cjs tests/adapter.cjs` for dependency-free tests. Browser checks use externally available Playwright and installed desktop browsers. See [test details](docs/testing.md) for versions, commands and untested environments.

First release. To replace it, preserve your captures and exports and open the new file separately. Keep an older copy for rollback. MIT © 2026 xytlx.
