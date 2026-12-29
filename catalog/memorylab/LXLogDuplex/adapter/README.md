# LXLogDuplex adapter 0.1.1

Use Node.js 20 or later. No packages or installation are needed. Keep main.cjs and core.cjs together.

## Run locally

- For a local MCP server, run `node main.cjs`. In a client set command to `node` and give the absolute path of main.cjs as the first argument. The default mode waits for JSON-RPC lines on standard input. Only version 2025-11-25 is offered.
- For one report, run `node main.cjs --stdin` and supply this object through standard input, then close the stream. Use `--help` for options or `--lang zh-CN` to change descriptions and help. Default language is English.

```json
{"messages":[{"role":"user","content":"Find a map"},{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"find_map","arguments":"{}"}}]}],"events":[{"role":"tool","tool_call_id":"c1","content":"Map 3"}]}
```

The report includes a parsed source, rebuilt messages, pair references, unresolved evidence and a summary. This example matches c1 to Map 3. For an interactive protocol check, send one line at a time, waiting for the initialization response before continuing.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"rebuild_transcript","arguments":{"messages":[{"role":"user","content":"Find a map"},{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"find_map","arguments":"{}"}}]}],"events":[{"role":"tool","tool_call_id":"c1","content":"Map 3"}]}}}
```

Use one conversation, exact string IDs and ordered messages. Tool results can be inline or in events. If a call ID repeats across user turns, include a numeric turn on the external result, starting at 1. The prelude is turn 0. Separate calls use type tool_call with id, function and a zero-based message_index for an existing assistant. Do not supply duplicate copies. Resolve flagged records before reuse. The service does not open user files, write to disk, connect to networks or run recorded tools. Your client may share content externally. Treat log text as untrusted. Limit input or each complete frame to 1 MiB, 5,000 combined records and 40 levels of nesting. Use strings for exact numbers.

## 简体中文

解压后用 Node.js 20 或更新版本运行 `node main.cjs --lang zh-CN`。接入本地 MCP 客户端时，命令填 `node`，参数依次为 main.cjs 的绝对路径、`--lang`、`zh-CN`。独立处理请用 `node main.cjs --stdin`，输入上方 JSON 对象并结束输入。示例会将 c1 与 Map 3 配对。输入只含一段会话，跨回合复用 ID 时，外部结果需标注从 1 起算的 turn。报告字段保持英文。服务本身不联网、不写文件、不执行日志中的工具。助手可能另行发送数据，请先检查敏感内容。
