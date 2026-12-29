# LXPollAvocet adapter 0.1.0

Use Node.js 22 or later. Extract the whole archive to one folder. Keep main.cjs, core.cjs, LICENSE and this guide together. No package installation is needed.

In an MCP client that supports the 2025-11-25 protocol, add a local stdio server. Use `node` as the command and the absolute path of the extracted `main.cjs` as its single argument. For clients using an mcpServers map, replace the example path below. Paths with spaces stay in one argument. Use forward slashes on Windows.

```json
{
  "mcpServers": {
    "pollavocet": {
      "command": "node",
      "args": ["C:/Tools/LXPollAvocet/main.cjs"]
    }
  }
}
```

Choose `pollavocet_analyze`. Supply a string containing JSON Lines or a JSON array. The adapter never dereferences a path or URL. Review and redact identifiers and any unrelated log text before sharing. A host may transmit tool arguments and results to a model. Use the offline HTML instead for data that must stay outside a host.

## Local smoke test

Open a terminal in the extracted folder. Run `node main.cjs`. It waits silently. Paste these four lines one at a time, ending each with Enter. Expect three responses. The notification has no response. Stop with Ctrl+C.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"pollavocet_analyze","arguments":{"log":"[{\"task\":\"batch\",\"at\":0,\"type\":\"start\"},{\"task\":\"batch\",\"at\":2,\"type\":\"poll\",\"id\":\"r1\"},{\"task\":\"batch\",\"at\":2.1,\"type\":\"return\",\"id\":\"r1\",\"status\":\"empty\",\"tokens\":51},{\"task\":\"batch\",\"at\":11,\"type\":\"complete\"}]","language":"en","options":{"fixed":2,"initial":2,"factor":2,"cap":8,"budget":3,"tokensPerPoll":15}}}}
```

The final result has one empty poll with 51 recorded tokens. Fixed checks use six requests, with one second of delay. Backoff uses three, with three seconds of delay. Estimated totals are 90 and 45 tokens. Change `language` to `zh-CN` for a Chinese summary. English is the default. Field names remain stable. The server is stateless between calls and stores no settings or logs.

To reduce the result size, set the optional tool argument `detail` to `summary`. It omits task identifiers, individual requests and per-task estimates from the response. The input is still visible to the host. The default is `full`.

## Data and limits

Each record needs string `task`, numeric seconds `at` and `type`. Use a distinct task per run. Pair a `poll` and `return` with the same string `id`. Each return has `status` equal to `empty`, `output`, `done` or `unknown`. Either side may carry `tokens` for that request alone. An explicit `gap` needs `until`. A `start` and a separate `complete` enable simulation. The first check follows the initial wait, detection uses the first check on or after completion, and each backoff wait is multiplied up to the cap. No latency or jitter. The recommendation minimizes requests then mean delay under the worst-delay budget. Missing totals are null. A known subtotal may be partial.

Use one UTF-8 JSON-RPC object per line up to 2 MiB including escaping. Log size is limited to 1 MiB, 5,000 records, 200 tasks, 100 characters per identifier and 31 days per simulated task. Millisecond precision. See tools/list for integer ranges and defaults. Invalid JSON-RPC produces an error object. Invalid trace data produces isError with a brief message. Successful structuredContent includes observed, tasks, skipped and simulation. Text also contains the report for clients that only display text.

## 简体中文

需要 Node.js 22 或更高版本。完整解压后，在 MCP 客户端新建本地 stdio 服务，命令填 `node`，唯一参数填解压后的 `main.cjs` 绝对路径。使用上面的四行可在解压目录手动测试。运行 `node main.cjs` 后逐行粘贴并回车，通知行无返回。按 Ctrl+C 结束。用 `pollavocet_analyze`，将日志文本传入 `log`，指定 `language` 为 `zh-CN`。日志中的时间单位为秒，仅有明确开始和完成时点才可模拟。不会自动读取文件、联网或保存日志。宿主可能把内容传给模型，使用前请脱敏。
