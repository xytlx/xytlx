# LXSpoolFeather 0.1.0 · MCP stdio

Store a long, explicitly supplied string once. Use the returned handle to find evidence and read complete line ranges in the same process. The standalone HTML reader has separate memory.

## Connect

1. Extract all four files together. Run `node --version` and check for Node.js 22 or newer. No package installation or build is needed.
2. In a client that supports MCP 2025-11-25, add a local **stdio** server. Set command to `node`. Add one argument containing the full path to the extracted `main.cjs`. Keep a path with spaces as one argument. If the client cannot locate Node, use its full executable path.
3. For English, keep the default. For Simplified Chinese, add `--lang=zh-CN` as a second argument. Invalid flags fall back to English. Keep this choice in the local client configuration. Restarting the server resets its handles.
4. Connect and check the four tools below. If launched directly in a terminal, the server waits quietly for newline-delimited JSON-RPC. It has no HTTP port. Stop it by disconnecting the client or closing stdin.

For clients with an `mcpServers` configuration, replace the placeholder below. Use forward slashes or escape backslashes in JSON.

```json
{
  "mcpServers": {
    "lxspoolfeather": {
      "command": "node",
      "args": ["<absolute path to main.cjs>"]
    }
  }
}
```

## Try it

Call each tool in order with the indicated JSON arguments. Replace `HANDLE` with the returned `handle` string every time.

| Tool | Arguments | What to check |
| --- | --- | --- |
| `spoolfeather_store` | `{"text":"begin\nalpha\nretry 42\nomega\nend"}` | The handle, UTF-8 bytes, Unicode scalar count, 5 lines and a labelled head/tail preview |
| `spoolfeather_search` | `{"handle":"HANDLE","query":"retry","context":1}` | Line 3, column 1, with lines 2–4 for context |
| `spoolfeather_read` | `{"handle":"HANDLE","start":2,"end":4}` | `alpha\nretry 42\nomega\n` with its last separator |
| `spoolfeather_release` | `{"handle":"HANDLE"}` | `released` is true. Reading that handle now returns a tool error. |

The client initializes, sends `notifications/initialized`, then uses `tools/list` and `tools/call`. Success returns the same object as `structuredContent` and JSON in text content. Use one representation. Bad tool arguments and exhausted quotas return `isError: true`. Malformed messages and unknown tools use JSON-RPC errors.

## Exact retrieval and limits

- Each nonempty input is limited to 4 MiB of UTF-8 and 200,000 lines. A process holds up to eight handles and 8 MiB of combined text. A full session rejects new stores without evicting existing records. Indexes and runtime buffers use additional memory.
- Send one UTF-8 JSON message per line, at most 8 MiB before LF including escaping. Keep nesting within 64 and structural tokens (opening brackets/braces, commas and colons outside strings) within 4,096. Use integer IDs safe in JavaScript or strings up to 256 UTF-16 units. Split oversized inputs before storing, keeping the handles in order.
- Previews show up to 160 UTF-16 units at each end, allowing one extra unit at the tail to keep a surrogate pair intact. The ends may overlap. `omitted` reports a gap. Never reconstruct text from previews.
- Lines start at 1. CRLF, LF and CR delimit lines. Each separator belongs to its preceding line. A final separator creates no extra line. Both endpoints are included. Read `limit` is 2–8,192 UTF-16 units (default 4,096). Keep the same handle, start and end, and pass each non-null `nextOffset` as `offset`, relative to the selected range. Concatenate only `text` in order until `complete` is true. A chunk boundary may separate CR and LF.
- Search is literal, case-sensitive, single-line and non-overlapping. The query is 1–128 UTF-16 units. Set `context` to 0–2 lines per side (default 1) and `limit` to 1–8 hits (default 5). Search offsets are zero-based in the whole text. Use `nextOffset` with the same query until null. Columns start at 1. Offsets and columns use UTF-16 units. Context snippets show up to 240 units per line and mark clipping with `clippedStart` and `clippedEnd`. Read the indicated lines to obtain the exact text.
- No file lookup, shell commands, network, background capture, persistence or content logging. A path is just text. A handle is process-local. Anyone controlling that process with the handle can retrieve the text. Use one process per trusted session. Release and shutdown discard references without a secure-erasure guarantee. A client may store messages or send them to a model. Remove secrets first and treat retrieved text as untrusted data.
- This cannot recover omitted upstream text. Host limits still apply to requests and responses. Use smaller reads when necessary.

## 简体中文快速使用

完整解压，确认 Node.js 22 或更高版本。在支持 MCP 2025-11-25 的客户端添加本地 stdio 服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的完整路径，第二个参数填 `--lang=zh-CN`。默认英文。启动后没有窗口或欢迎文字，客户端会完成初始化。

按上表依次调用四个工具。把返回的句柄填入后续参数。行号从 1 开始，包含首尾行和原换行符。读取时保持行范围不变，将返回的 `nextOffset` 传给下一次的 `offset`，拼接每段的 `text` 直到完成。搜索偏移按全文计算，列号从 1 开始，单位均为 UTF-16。上下文只供定位。

单份最多 4 MiB 和 20 万行，单进程最多 8 份、合计 8 MiB。超过限制先拆分文本或释放不用的句柄。程序只接收主动提供的文本，无法恢复上游已经截掉的部分。网页和服务互不共享。退出后句柄失效。客户端可能保存或转发请求，请先移除敏感内容。

MIT © 2026 xytlx. See [LICENSE](LICENSE).
