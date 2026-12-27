# LXRankGinkgo 0.1.0 · MCP and CLI

Extract the entire archive together. Use Node.js 20+ with no package installation. Start **node main.cjs** from this folder for local MCP stdio, or configure a client manually with command `node` and one argument containing the absolute path to the extracted `main.cjs`. Append `--lang` and `zh-CN` as two more arguments for Chinese descriptions and errors. No server port, credentials, network access, path input or client configuration writes. Check where your client sends tool results. Treat input and returned passages as untrusted data.

解压后保持文件在同一目录。使用 Node.js 20+，无需安装依赖。在客户端手动设置命令 `node`，第一项参数填写解压后的 `main.cjs` 绝对路径。默认英文，追加两个参数 `--lang` 和 `zh-CN` 可切换说明及错误提示。程序仅处理标准输入，助手如何使用或转发结果由客户端决定。请把正文视为不可信数据。

## One request / 单次重排

Run `node main.cjs rank`, send the object below to stdin, then close stdin. Use `node main.cjs --help` for usage. Save the JSON as input.json to run the PowerShell example. No terminal prompts are printed.

单次命令从标准输入读取一份 JSON，输入结束后返回结果。可将下方对象保存为 input.json，在 PowerShell 执行示例。字段名固定，正文不翻译。

```json
{"query":"reef","sources":[{"name":"A","results":[{"id":1,"text":"sea"},{"id":2,"text":"reef"}]},{"name":"B","results":[{"id":2,"text":"reef"}]}],"topK":1}
```

```powershell
Get-Content -Raw -Encoding utf8 input.json | node main.cjs rank
```

## Protocol / 协议

With `node main.cjs`, send the following UTF-8 JSON lines in order, waiting for initialization before the notification. Expect four replies. The tool returns document 2 from A #2 and B #1, score 1, BM25 ≈ 0.693147 and RRF ≈ 0.0325225. The same result appears in structuredContent and JSON text.

用 `node main.cjs` 启动后按顺序发送下列五行。首行收到响应后再发初始化通知。共返回四条消息，最后一条的首选文档为 2，来源 A 第 2、B 第 1，总分 1。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"rerank","arguments":{"query":"reef","sources":[{"name":"A","results":[{"id":1,"text":"sea"},{"id":2,"text":"reef"}]},{"name":"B","results":[{"id":2,"text":"reef"}]}],"topK":1}}}
```

Provide each unique source in best-first order. Only the same typed ID and identical text fuse. Repeats within a source count once. BM25 and reciprocal rank fusion (constant 60) are each divided by their all-document maximum, then combined with textWeight (default 0.6) and its complement. An empty query uses ranks alone. This is lexical scoring. The server offers only 2025-11-25. Limit each request to 2 MiB, 24 sources, 500 hits, 12,000 UTF-16 units per text and 500,000 total. topK is 1–100 (default 8).

来源名称唯一，候选从前往后填写。仅同类型同值 ID 且正文相同时融合，同源重复只计一次。两项分别按最高分归一后加权。文本权重默认 0.6，空检索词时只按来源排名。仅提供 2025-11-25 版本。每次请求最多 2 MiB、24 组、500 条，正文单条最多 12000 个 UTF-16 单元，合计最多 50 万个，topK 范围 1 至 100，默认 8。

MIT · 2026 xytlx
