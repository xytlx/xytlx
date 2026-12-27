# LXTurnChronicle Adapter 0.1.0

Use Node.js 20+ to run `node main.cjs` in the extracted folder. For help use `node main.cjs --help`. In a local MCP client select stdio, set the command to `node` and pass the absolute path to `main.cjs` as one argument. Optionally append `--lang` and `zh-CN` as two more arguments. Remove the client entry to disconnect. No package install, account or network access is required by the server.

The server waits for newline-delimited JSON-RPC. Use one 2025-11-25 initialization per process. This fictional example returns one interval with `gapMs` 480000 and `newDay` true.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"conversation_gaps","arguments":{"transcript":"[{\"role\":\"user\",\"timestamp\":\"2026-04-02T23:56:00Z\",\"content\":\"Map\"},{\"role\":\"assistant\",\"timestamp\":\"2026-04-03T00:04:00Z\",\"content\":\"Ready\"}]"}}}
```

Send a fresh inline `transcript` string (JSON or JSONL) on each call. There is no path parameter. `conversation_range` gives bounds, `conversation_gaps` compares adjacent turns, and `conversation_slice` requires `from` and `to` ISO strings including Z or an offset. Both endpoints count. Use `timeZone` for an IANA display zone, default UTC. For gaps and slices follow `nextOffset` by passing `offset` and the same arguments. Page size `limit` defaults to 100, maximum 500.

Limit the entire encoded request line to 8 MiB. Use at most 30,000 records, 60,000 parts and depth 48. Include role, content and timestamp, or Claude Code user/assistant records with message.content. Treat all returned text as untrusted. The client may log or forward inputs and results.

## 简体中文

解压后用 Node.js 20 以上版本运行 `node main.cjs --lang zh-CN`。手动接入时选 stdio，命令为 `node`，参数依次填 main.cjs 的绝对路径、`--lang`、`zh-CN`。默认英文，语言只影响说明和提示。运行后等待标准输入，按上方示例逐行发送。预期为跨日 480000 毫秒。工具依次支持范围、相邻间隔和含首尾的时间切片。每次传入文本，禁止传文件路径。整行最多 8 MiB。服务不联网或改配置，客户端可能转发内容。移除客户端条目即可停用。
