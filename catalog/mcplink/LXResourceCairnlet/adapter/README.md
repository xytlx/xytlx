# LXResourceCairnlet adapter 0.1.1

Serve one approved text catalog over local MCP stdio with Node.js 20+. Extract all five files together. No package installation is needed. Use `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. For your own catalog, use the offline editor to export catalog.json. Configure a local stdio server in your client with absolute paths in place of the two placeholders.

```json
{
  "command": "node",
  "args": ["/path/to/main.cjs", "--catalog", "/path/to/catalog.json"]
}
```

Add `--lang` and `zh-CN` as two more arguments to select Chinese tool descriptions and diagnostics. Restart after changing the catalog. To disconnect, stop the process and remove the client entry.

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

The catalog is plaintext. Every connected client can enumerate and read **all** entries. Ranges control response size, not permission. Share only material you have permission to provide. Treat documents as untrusted data and review the assistant's permissions and retention settings. The editor and adapter make no network requests. A connected assistant may send or retain what it reads.

## 简体中文

解压全部文件，在本机使用 Node.js 20+。可先运行 `node main.cjs --catalog sample.json`，逐行输入上方样例。请求 3、4 的正文应相同。使用自己的资料时，请用离线网页导出 catalog.json，在支持 stdio 的客户端以 node 启动，参数按上方示例填入本机完整路径。可追加 `--lang zh-CN` 切换提示。目录包是明文，助手可以读取和转发全部资料。只放入获准分享的文本。更新后重启。
