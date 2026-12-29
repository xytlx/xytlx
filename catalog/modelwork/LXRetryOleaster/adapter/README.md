# LXRetryOleaster 0.1.0 · stdio

Compare retry and fallback decisions offline. Requires Node.js 22+ on the same machine. Keep this folder together. No installation, provider credentials, network permissions or package manager are needed.

## First run

1. Extract the adapter ZIP to a permanent folder. In that folder, run `node --version` and check the major version is 22 or later.
2. Try the included four-message exchange. In PowerShell use `Get-Content -Encoding utf8 ./example.ndjson | node ./main.cjs`. In a POSIX shell use `node ./main.cjs < example.ndjson`.
3. The three output lines are the initialization result, tool description and comparison. The notification has no reply. The last line reports A at 194 ms in 4 attempts and B at 20 ms in 2 attempts.
4. In a local MCP host, create a stdio entry. Use `node` as the executable or provide its full path. Put the absolute path to the extracted `main.cjs` in one argument. Example for hosts that use an mcpServers object, replacing the placeholder with the actual path and using forward slashes on Windows.

```json
{
  "mcpServers": {
    "lxretryoleaster": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-folder>/main.cjs"]
    }
  }
}
```

Restart the connection and list tools. Select `lxretryoleaster_compare`. Use the entire **Scenario & policies** JSON from the standalone page as the arguments object. For Chinese descriptions and messages add `--lang=zh-CN` as a separate argument after the script. Default is English. The call-level `language` option overrides the summary and validation language. Protocol keys are stable. Host configuration is the only persistent setting.

Launching `node main.cjs` with no input waits silently for requests. Close stdin to exit. There is no HTTP listener. Check the executable, folder path and protocol version if the host cannot connect.

## Input and limits

Each UTF-8 JSON-RPC 2.0 message occupies one newline-terminated line of up to 262,144 bytes before LF. Use MCP 2025-11-25. Initialize first, send notifications/initialized, then tools/list or tools/call. Consult [the complete exchange](example.ndjson) for literal input. The tool schema is provided by tools/list.

- `models` contains 1–12 ordered objects with unique, nonblank `name` (up to 64 characters) and `events` (1–21 entries). Each event has `ms` and `outcome`. Use `ok`, `rate_limit`, `server`, `timeout`, `network`, `auth` or `invalid`. Only rate_limit may include `retryAfterMs`.
- `A` and `B` each require `timeoutMs`, `retries` (0–20 additional attempts per model), `mode` (fixed or exponential), `backoffMs`, `rateLimitMs`, `budgetMs` and `rules`. The rules map each of the six failure outcomes to retry, switch or stop.
- All times are integer milliseconds from 0 to 3,600,000. The timeout must be positive. The total budget is from 1 to 86,400,000. Optional `language` is en or zh-CN. Do not include other fields.

Both runs consume separate copies of each model's events. The first success wins. Late events become timeouts. A same-model retry uses the initial delay or doubles the previous base delay. Rate limits raise this delay to at least the larger of the policy floor and event hint. Switching is immediate. Each model starts at event one. A budget can truncate the request or the wait. Missing responses stop that run with incomplete and missingAttempt.

The result has A and B inside structuredContent. Each includes status, terminal model, elapsedMs, waitMs, attempts and timeline. The first text item mirrors that JSON and the second is a short summary. Invalid scenarios return isError. Protocol errors use JSON-RPC error objects. No data is fetched or saved by the adapter. Your chosen host may process or log tool arguments and responses. Use synthetic or sanitized data.

## 简体中文

解压后保留文件在同一目录。需要 Node.js 22 或更高版本。在该目录用 PowerShell 运行 `Get-Content -Encoding utf8 ./example.ndjson | node ./main.cjs --lang=zh-CN`，最后一行应显示 A 用时 194 毫秒、4 次尝试，B 用时 20 毫秒、2 次尝试。直接启动后静默等待输入是正常现象。

在本地 MCP 客户端中添加标准输入输出服务，命令填 `node`，参数依次填解压后的 main.cjs 绝对路径和 `--lang=zh-CN`。重新连接后调用 `lxretryoleaster_compare`，参数填网页版导出的“场景与策略”完整 JSON 对象。支持 MCP 2025-11-25，每行最多 256 KiB。服务不联网、不保存输入。客户端可能记录调用，请使用脱敏数据。
