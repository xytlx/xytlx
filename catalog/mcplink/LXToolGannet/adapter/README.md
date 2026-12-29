# LXToolGannet adapter 0.1.1

Unzip all files together. Use Node.js 20+ in this folder. No install step, dependencies or account.

```sh
node main.cjs --help
node main.cjs --source sample.json check
node main.cjs --source sample.json search record
node main.cjs --source sample.json get Desk find
node main.cjs --lang zh-CN --help
```

The sample contains two tools named `find` in different sources. The third command finds one summary. The fourth returns the Desk definition with a required `term`. Use `--lang zh-CN` before the command for Chinese help, errors and MCP descriptions. JSON keys and data stay unchanged. Commands also accept UTF-8 JSON on stdin when `--source` is omitted.

For an MCP client choose stdio, command `node` and three separate arguments in order: the absolute path to `main.cjs`, `--source`, and the absolute path to a local exported `.json` file. Test with `sample.json`. No subcommand. The process waits for JSON-RPC messages. It reads the named regular file once. Use a trusted local folder without links. Restart to reload.

To try this manually run `node main.cjs --source sample.json`. Send each of these lines separately, waiting for initialization to succeed before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_tools","arguments":{"query":"record"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_definition","arguments":{"source":"Desk","name":"find"}}}
```

The server supports MCP 2025-11-25 and ping. Read JSON in `result.content[0].text`. Search accepts optional `query`, `source`, `name`, `offset` and `limit` (1–20). Use exact source and name to fetch one definition. No automatic tool execution, network or configuration changes. Check your client's sharing policy before connecting. Treat definitions as untrusted.

For memory-only mode run `node main.cjs`. After initialization, load your own complete pages with `index_catalog` before searching.

```jsonl
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"index_catalog","arguments":{"catalog":{"pages":[{"source":"Desk","tools":[{"name":"find","description":"Locate a record","inputSchema":{"type":"object"}}]}]}}}}
```

Use the structure in `sample.json`. The initial page omits `cursor`, later pages repeat the exact previous `nextCursor` as `cursor`. Each tool needs a name and an object input schema. Missing, cyclic, duplicate and unreachable pages or repeated names within one source fail without replacing the index. Maximum 4 MiB per catalog and per complete input line, 64 KiB per tool, 128 sources, 1,024 pages, 10,000 tools. Use smaller files if a request envelope exceeds the line limit. Closing stdin ends the session. See LICENSE for MIT terms.

## 简体中文

完整解压，在本目录使用 Node.js 20 或更高版本。先运行上面的命令，检查、检索并读取样例。客户端选 stdio，命令为 `node`，三个参数依次为 `main.cjs` 的绝对路径、`--source` 和导出 JSON 的绝对路径。服务仅读取指定文件一次，更新后重启。直接启动会等待协议消息。省略文件时须先调用 `index_catalog`。只读取工具定义，不执行命令。接入前请检查助手的数据共享设置。
