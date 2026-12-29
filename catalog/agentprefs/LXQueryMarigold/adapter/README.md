# LXQueryMarigold 0.1.1 · MCP stdio

Use Node.js 20 or later. Extract all files together. From this directory run `node main.cjs --help`. A client should launch `node` with the absolute path to `main.cjs` as its first argument. Add separate arguments `--lang` and `zh-CN` for Chinese descriptions and messages. There is no package installation, port, persistent service or client configuration step performed by this program.

For a client with an mcpServers section, replace the placeholder below with the extracted path. Use forward slashes in a Windows JSON path.

```json
{
  "mcpServers": {
    "LXQueryMarigold": {
      "command": "node",
      "args": [
        "<absolute path to extracted main.cjs>"
      ]
    }
  }
}
```

Send the following UTF-8 lines over stdin, one JSON-RPC message per line. Keep the result.structuredContent from request 3 independently. Send that object alone to the person using the offline page. Request 4 shows how to compare an exported reply with that original.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"example","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_sheet","arguments":{"sheet":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"check_reply","arguments":{"original":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]},"reply":{"sheet":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]},"answers":[{"id":"size","choice":"A6"}]}}}}
```

The last structuredContent is

```json
{"items":[{"id":"size","status":"passed","answer":{"id":"size","choice":"A6"}},{"id":"note","status":"pending","reason":"unanswered"}]}
```

The two tools are stateless. Give each sheet and question a short stable ID and string version. Use up to 30 questions, each with 0–8 distinct string options, an optional topic and optional context. A reply contains the sheet and an answers array. For each answered ID use exactly one of choice (exact option), custom (nonblank text) or deferred (true). Omitted and deferred answers are pending. Stale versions and conflicting content never pass. A match does not establish identity, authorization or freshness beyond the supplied original. No action is performed. Use a separately trusted original and review all text as untrusted data.

Only the 2025-11-25 protocol version is offered. Each line is limited to 2 MiB. No network or user files are accessed by the tools. A client may retain or transmit its own inputs and outputs. Stop by closing stdin.

## 简体中文

解压全部文件，在支持本地标准输入输出的客户端中，将启动程序设为 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。需要 Node.js 20 或更新版本。可接着传入两个参数 `--lang` 和 `zh-CN`，也可运行 `node main.cjs --lang zh-CN --help`。默认英语，协议字段固定。不会自动改配置。

上面的逐行示例先握手，再生成和核对问题单。保留请求 3 的 structuredContent 原单副本，把单独的原单对象交给用户。用请求 4 的形式传入原单和网页导出的回复。第一题选 A6，第二题仍待答。工具无状态、不联网、不读写用户文件，不替人授权或执行决定。客户端如何存储和发送数据由客户端决定。关闭标准输入即可结束。
