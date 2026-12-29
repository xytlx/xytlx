# LXTokenFritillary 0.1.0 · MCP stdio

Measure a single response offline. Node.js 22+ is required. The service uses standard input and output only. Keep main.cjs and core.cjs together. No npm install, account, port, credentials or file access to the log are required. Input goes through your MCP client, which may retain or transmit it. Prefer counts over private text.

## Connect a client

1. Extract the complete adapter archive into its own folder. Check that `node --version` reports 22 or later. In that folder, run `node -p "require('node:path').resolve('main.cjs')"` to get the entry path.
2. Add a **local stdio server** in a compatible MCP client. Set the command to `node` and add the absolute path to main.cjs as one argument, including any spaces. If the client cannot find Node, use the output of `node -p "process.execPath"` for the command. For clients using an mcpServers object, merge this example into the existing configuration. Replace the placeholder, escaping backslashes or using forward slashes.

```json
{"mcpServers":{"lxtf":{"command":"node","args":["<absolute path to main.cjs>"]}}}
```

3. Reconnect and look for **lxtf_measure**. Call it with the JSON below. Your client handles initialization. Running `node main.cjs` alone waits silently for newline-delimited MCP messages. Close stdin to stop.

```json
{
  "language":"en",
  "stallMs":500,
  "events":[
    {"type":"request","ms":0},
    {"type":"delta","ms":200,"tokens":1},
    {"type":"delta","ms":800,"tokens":7},
    {"type":"end","ms":850,"tokens":7}
  ]
}
```

Expect firstMs 200, total 7, meanRate 10, one stall and tailMs 50. Use `language` equal to `en` (default) or `zh-CN` for each call. Keys stay stable. The same report is returned as structuredContent and serialized text. Save the latter as UTF-8 JSON to open in the standalone page. To replay via MCP send only events, stallMs and an optional language. A client may limit large responses.

## Contract

- MCP 2025-11-25, UTF-8 JSON-RPC 2.0, one message per line up to 2 MiB. Send initialize, notifications/initialized, tools/list and tools/call. Validation failures return isError. Protocol errors use JSON-RPC error codes. No other output on stdout.
- One ordered request, delta(s) and end, 3–4096 events. Use nonnegative safe integer ms on one clock and cumulative output tokens from zero to one billion. Omit prompt counts. End can include a final count. Use text fragments instead of tokens for character measurement, or cumulative characters for replay. Do not mix counter types. No raw text is returned.
- The first increase determines latency. Equal timestamps merge. A gap between consecutive increases at least stallMs (1–3,600,000) counts as one stall. Interval speed is added units divided by seconds. Mean excludes the first batch, first wait and final wait. One arrival gives null rates. Buffering may affect all observations.

## 简体中文

需要 Node.js 22 或更新版本。完整解压后保留 main.cjs 和 core.cjs。在解压目录运行 `node -p "require('node:path').resolve('main.cjs')"` 获取入口绝对路径。给兼容的 MCP 客户端添加本地 stdio 服务，命令为 `node`，唯一参数为入口绝对路径。路径含空格也作为一个参数。使用上方配置示例时只替换占位符，已有配置请合并保留。

重新连接后查找 **lxtf_measure**，用上方 events 示例调用。将 language 改为 zh-CN 即可获得中文摘要与输入错误提示。首延迟应为 200 毫秒，总量 7，均速 10 token/s，停顿一次，收尾 50 毫秒。客户端负责完成握手。单独启动时服务会等待标准输入，关闭输入即可退出。

每次输入一条流，按时间给出 3–4096 个事件，消息不超过 2 MiB。使用同一时钟的整数毫秒和单调不减的累计输出计数。无 token 时可改用每次新增的 text，按 Unicode 码点计算。停顿阈值默认 500 毫秒，包含等号。相同时刻合并，只有一次输出时速率为空。结果只含时间和数量等测量数据，可将返回的文本内容保存成 JSON 后在网页打开。服务本身不联网、不写日志，请留意客户端可能保存或转发输入。

[Tool protocol](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) · [Transport](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) · [MIT](LICENSE)
