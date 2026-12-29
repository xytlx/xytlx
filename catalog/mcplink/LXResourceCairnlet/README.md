# LXResourceCairnlet 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Give your assistant just the text documents you select. The same offline catalog works through MCP resources and two ordinary tools, including in clients that only call tools.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Offline catalog editor showing six sample documents and a resource read](docs/preview.png)

## Prepare documents

1. Double-click **LXResourceCairnlet.html** in a current desktop browser. No server or installation is required. Try the built-in sample or click **Add files** and select UTF-8 documents. The first import replaces the sample. Subsequent imports append.
2. Select each row to check the text. Adjust names and MIME labels if needed. Resolve duplicate names before export. Switch **Resources** or **Tools** for a local preview. **Text range** previews an excerpt. Copy request puts one JSON line on the clipboard.
3. Choose **Export JSON** to download `catalog.json`. It contains every document in full, even when filtering or previewing a range. **Open catalog** reopens a previous export. Ordinary JSON documents belong under **Add files**.

The editor reads only chosen files and keeps work in memory. Export before closing or reloading. Only an explicit language preference is stored locally when available. English is the default. Changing language does not translate documents, identifiers, or requests.

## Connect an assistant

Extract **LXResourceCairnlet-Adapter.zip** to a local folder. Install no packages. The adapter requires Node.js 20+ on your PATH. In an MCP client that supports local stdio, enter the command and the three separate arguments below. Replace the two example paths with absolute local paths. On Windows use forward slashes in JSON. The enclosing configuration varies by client.

```json
{
  "command": "node",
  "args": ["/path/to/main.cjs", "--catalog", "/path/to/catalog.json"]
}
```

Click **Connect assistant** in the editor for these steps. Ask your assistant to call `list_resources`, pick the exact URI, then call `read_resource`. Append `--lang` and `zh-CN` as separate arguments for Chinese descriptions and diagnostics. From source use `node adapter/main.cjs --catalog adapter/sample.json`. From the extracted adapter folder use the following example.

## Verify with the included sample

```sh
node main.cjs --catalog sample.json
```

A quiet terminal is normal. Send these lines in order via standard input, or configure your client to start the process directly.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"reader","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_resources","arguments":{}}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"read_resource","arguments":{"uri":"cairn://catalog/Field%20guide.md","offset":0,"limit":20}}}
{"jsonrpc":"2.0","id":4,"method":"resources/read","params":{"uri":"cairn://catalog/Field%20guide.md","offset":0,"limit":20}}
```

Expect six entries for request 2. Both `result.content[0].text` for request 3 and `result.contents[0].text` for request 4 contain `# Silverpine Reserve`. For native discovery send `{"jsonrpc":"2.0","id":5,"method":"resources/list","params":{}}`. End the input stream or press Ctrl+C to stop.

## Protocol and limits

- MCP stdio 2025-11-25. Send one UTF-8 JSON-RPC message per line, up to 64 KiB before LF. The server advertises its supported revision. Complete initialization only if the client accepts it. Diagnostics go to stderr in server mode.
- `resources/list` and the `list_resources` tool return the same ordered metadata. A page contains at most 32 items. Pass `nextCursor` back unchanged as `cursor` until omitted. Cursors belong to this process. Do not parse them.
- `resources/read` and `read_resource` take the exact listed URI and return the full document by default. Optional `offset` and `limit` are a local extension on the native method. For strict clients, use the tool for ranges. When either is present, offset defaults to 0 and length to 8192 Unicode code points. A length of 1–8192 is valid. Offset at the end returns empty text. Larger offsets fail. Combining marks count separately. List sizes are UTF-8 bytes.
- Tool results carry the native result in `structuredContent`. For text-only clients, the first text block holds the page as JSON or the requested text verbatim. Check `isError` on failures. Use the names exactly as listed, including URI escapes.
- One regular local .json file, no symlinks, URLs, UNC paths or directory access via requests. The server reads the selected file once. Restart to reload it. Use a trusted local folder, not a mapped drive or a shared writable directory. No remote proxy, prompts, subscriptions, dynamic templates, shell calls, automatic configuration or write methods.
- A catalog has `version: 1` and a `resources` array with 1–1,024 objects. Each has exactly `name`, `mimeType` and `text`. Limit 256 KiB per text and 8 MiB per JSON file, including escaping. Use valid UTF-8 text. Formats are labels only. Supported labels are text/plain, text/markdown, text/csv, text/tab-separated-values, text/x-log, application/json, application/yaml and application/xml.
- Names are case-sensitive, 1–120 code points, without outer whitespace, separators, colons, control or format characters. Single and double dots are reserved. URI construction normalizes names to NFC, then percent-encodes UTF-8 outside the unreserved set. Duplicate identifiers block the whole catalog. Same content under distinct names is allowed.

## Privacy and recovery

The catalog is plaintext. Every connected client can enumerate and read **all** entries. Ranges control response size, not permission. Share only material you have permission to provide. Treat documents as untrusted data and review the assistant's permissions and retention settings. The editor and adapter make no network requests. A connected assistant may send or retain what it reads.

If startup fails, verify both paths, permissions and file limits, then try the supplied sample. For an unknown URI, list again after restarting. Keep the prior catalog and adapter together for rollback. To disconnect, remove the manual client entry and stop that process. Original files are never changed.

## Build and test

From extracted source, run `node build.cjs` to reproduce the HTML using only built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs`. Optional desktop tests use Playwright as described in [testing](docs/testing.md). See [rights](RIGHTS.md) for scope and credits.
