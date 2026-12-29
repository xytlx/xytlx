# LXSignalChive

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find the first mismatch in a redacted MCP startup exchange and follow each request back to its source line. [简体中文](README.zh-CN.md)

## Start offline

1. Double-click **LXSignalChive.html** in a desktop browser. No server, account or installation is needed. The first example intentionally mismatches an ID.
2. Choose a different example, select **Open file**, or use **Paste / edit** and **Analyze transcript** (Ctrl+Enter or Command+Enter). Remove secrets before opening or pasting.
3. Select an arrow or a source row to follow the exchange. Use the previous, play and next controls to step through it. **View fix** opens a synthetic correction. **Export JSON** downloads the diagnostic report.

Switch between English and 简体中文 at the top. Only an explicit language choice is stored by this page. If local storage is blocked the choice lasts for the session. The page makes no network requests and only reads a file you select.

![A number and a string cause a response ID mismatch](docs/preview.png)

## Directed input

Use one startup per transcript. Mark the client with `C>`, `stdin:`, `client:` or `->`. Mark server stdout with `S>`, `stdout:`, `server:` or `<-`. Use `stderr:` for the separate log stream. Keep each JSON object on one physical line. Blank lines still count for line numbers. Use UTF-8 with at most 256 KiB, 500 lines and 64 KiB per line. Keep IDs as strings or safe integers.

```text
C> {"jsonrpc":"2.0","id":7,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Orbit","version":"1.0"}}}
S> {"jsonrpc":"2.0","id":7,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"Delta","version":"1.2"}}}
C> {"jsonrpc":"2.0","method":"notifications/initialized"}
C> {"jsonrpc":"2.0","id":8,"method":"tools/list"}
S> {"jsonrpc":"2.0","id":8,"result":{"tools":[]}}
```

This example produces `status = "ok"`. Change only the second ID from `7` to `"7"` to get `id_type` at line 2, related to line 1. When redacting, substitute equal IDs consistently and preserve their types.

## Scope and privacy

A report contains fixed diagnostic codes, line references, direction, message categories, ID types, recognized versions, tools availability, and synthetic advice where applicable. It omits payloads, ID values, names, error messages and logs. Export never saves the input. Keep your own copy before closing. Raw data remains visible in the editor. This is **not a redaction utility**.

The checker follows initialize, its response, known capability shapes, notifications/initialized and the first tools/list exchange if present. It correlates pings independently in each direction. The earliest definite error takes priority, followed by incomplete evidence and then warnings. A missing reply alone cannot establish a crash. A changed or unfamiliar revision requires checking peer support. The local reference set is 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05. This is a targeted startup check. It does not validate every protocol field, tool result or schema, capture live traffic, inspect PATH, repair configuration, authenticate or contact servers.

## Node adapter

Use Node.js 20 or later. Extract the whole **LXSignalChive-Adapter.zip** to a folder you control. In the source tree, open the **adapter** folder instead. No install step or npm packages are needed. Run the following from that folder in PowerShell 7 with the directed sample saved as UTF-8 in `sample.txt`.

```powershell
node main.cjs --help
Get-Content -LiteralPath ./sample.txt -Raw -Encoding utf8 | node main.cjs --analyze --lang zh-CN
```

In a POSIX shell use `node main.cjs --analyze < sample.txt`. The CLI reads only standard input. A completed diagnostic writes JSON and exits 0 even if it finds an error. Invalid or oversized input exits 2. Use `--lang en` or `--lang zh-CN` for one run. Only `node main.cjs --set-lang zh-CN` or `node main.cjs --set-lang en` explicitly saves a preference in `.lx-language` next to the script. English is the default for missing or invalid settings. Use a per-run flag in a read-only folder.

### Connect a working MCP client

1. Add a local stdio server in your client. Choose the Node executable and pass the absolute path to the extracted `main.cjs` as its first argument. If the client does not inherit your shell PATH, use the absolute path to Node as well.
2. If your client uses an `mcpServers` object, merge the entry below after replacing the path. Use forward slashes in JSON. Other clients may use different configuration keys. No automatic configuration occurs.
3. Reconnect, look for `diagnose_handshake` and pass one string named `transcript`. Use a separate healthy client to review a failed session. Do not give the tool a file path.

```json
{
  "mcpServers": {
    "LXSignalChive": {
      "command": "node",
      "args": ["ABSOLUTE_PATH_TO_EXTRACTED_FOLDER/main.cjs", "--lang", "en"]
    }
  }
}
```

From the source root `node adapter/main.cjs` starts the server. After extracting the adapter, use `node main.cjs`. A silent terminal is expected. It waits for newline-delimited UTF-8 JSON-RPC on stdin. This server advertises **2025-11-25** and proposes that revision if asked for a different one. A client that cannot accept it should disconnect. The outer line limit is 2 MiB. The following four input lines are a protocol smoke test. Send them in order, waiting for the initialization reply before sending the notification. Do not prefix the outer messages with direction markers.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"diagnose_handshake","arguments":{"transcript":"C> {\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2025-11-25\",\"clientInfo\":{\"name\":\"Demo\",\"version\":\"1\"},\"capabilities\":{}}}\nS> Welcome"}}}
```

Expect replies for IDs 1, 2 and 3. The notification has no reply. ID 3 returns `result.isError = false` with `result.structuredContent.first.code = "stdout"` and `line = 2`. The same report is in `content[0].text`. Invalid tool arguments return `isError`, while unknown methods or tools return JSON-RPC errors. No commands, URLs or file names in the transcript are executed. A host or assistant may retain its own requests. Redact before sending.

## Build and verify

**LXSignalChive-Source.zip** contains the full source. Extract it and run `node build.cjs` from the project root to rebuild the standalone HTML using only Node built-ins. Run `node --test tests/core.cjs tests/adapter.cjs` and see [testing notes](docs/testing.md) for offline browser checks. Compare downloaded files with **SHA256SUMS.txt** before use. Version 0.1.1 is the first release. Remove the extracted folder and any manual client entry to uninstall. [MIT](LICENSE) · [Rights](RIGHTS.md)
