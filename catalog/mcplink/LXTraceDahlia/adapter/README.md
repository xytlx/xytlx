# LXTraceDahlia 0.1.0

Analyze local MCP traces and test stdio progress. Keep the extracted folder together. [简体中文](#简体中文)

## Local tool and command line

Use Node.js 20+ and extract the complete adapter ZIP. With a source checkout, open the `adapter` directory. Run these commands in PowerShell 7 with UTF-8 output. Use a new output filename to avoid overwriting any file.

```powershell
node main.cjs --help
Get-Content -Encoding utf8 example.jsonl | node main.cjs --analyze
Get-Content -Encoding utf8 example.jsonl | node main.cjs --follow --stall-ms 5000
node probe.cjs > trace.jsonl
```

On macOS or in a POSIX shell use `node main.cjs --analyze < example.jsonl` or `node main.cjs --follow < example.jsonl`. With `--follow` you can also paste one line at a time, pressing Enter after each. Close stdin to finish. The report includes `calls` and `events`. Follow mode emits a delta with the event, its matched call when available and stalled call line numbers. Use `--lang zh-CN` for Chinese help, errors and MCP messages. English is the default, including for unknown preferences. Set the option on your command or in your client to keep the choice. JSON keys, status codes and supplied text stay unchanged.

`probe.cjs` starts only the adjacent server using the same Node executable. It sends two concurrent requests with synthetic input, records the actual messages and receipt times after initialization, and exits nonzero on a mismatch. Open `trace.jsonl` in the offline viewer. Request 21 should have 12 increasing updates before completion. Request 22 omits the token and should have none. Timestamps reflect the run and may coincide.

## Connect an MCP client

1. In a client that supports local stdio servers, add an entry named `dahlia`. Use `node` as the command and the absolute path of the extracted `main.cjs` as its only argument. For Windows, forward slashes in a quoted drive path work. The example below uses a common configuration shape. Follow your client's field names and preserve other entries.
2. Start or reconnect the server. It must discover `analyze_progress`. Without a client, `node main.cjs` waits silently for newline-delimited JSON-RPC on stdin. Run `node adapter/main.cjs` from a source root.
3. Pass the contents of `example.jsonl` as the `jsonl` string. To request progress, the client must place `_meta.progressToken` in the outer request's `params`, outside `arguments`. A trace token inside the input does not request progress from this server.

```json
{"mcpServers":{"dahlia":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

For a reproducible protocol check, send one complete line per message. Wait for the initialization response before the second line. Use the last line as the tool request in an initialized session.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_progress","arguments":{"jsonl":"{\"jsonrpc\":\"2.0\",\"ts\":0,\"id\":7,\"method\":\"tools/call\",\"params\":{\"name\":\"catalog\",\"_meta\":{\"progressToken\":\"a\"}}}\n{\"jsonrpc\":\"2.0\",\"ts\":600,\"method\":\"notifications/progress\",\"params\":{\"progressToken\":\"a\",\"progress\":2,\"total\":2,\"message\":\"Indexed\"}}\n{\"jsonrpc\":\"2.0\",\"ts\":900,\"id\":7,\"result\":{\"content\":[]}}"},"_meta":{"progressToken":"demo"}}}
```

Expect three `notifications/progress` messages with token `demo`, progress 1, 2, 3 and total 3 before result 3. Parse `result.content[0].text` as JSON. The first call should have `status` equal to `complete`, `count` 1 and `elapsedMs` 900. Remove outer `_meta` and repeat with a fresh ID to get the same report without progress. Inspect client protocol logs as well as its UI. A fast call can finish between paints. The probe proves receipt by that local client alone.

### Boundaries

- Protocol 2025-11-25, also negotiates 2025-06-18 and 2025-03-26. No HTTP, network access, client configuration changes, credentials, file paths as tool input or third-party dependencies. The server reads stdin and writes protocol frames to stdout. Your host can log or transmit tool inputs and outputs. Use synthetic or redacted data.
- UTF-8 JSONL up to 512 KiB and 3,000 rows per trace. The combined request frame must fit 2 MiB. Up to eight active analyses, each with up to 32 batches. Each notification reports rows actually processed. String or safe integer tokens must be unique among active requests. Strings for IDs, tokens and tool names are limited to 256 UTF-16 units. Messages are limited to 1,024 units. Numeric progress and optional totals can be fractional.
- Optional `appendJsonl` adds rows to `jsonl` for that call. `throughLine` replays a prefix of the combined input starting at line 1. `stallMs` accepts integers from 1 to 86400000 and defaults to 10000. Calls retain no session history. Bad rows are marked in mixed input. Entirely invalid traces produce a tool error. Invalid parameters produce JSON-RPC errors.
- Analyze one session in capture order. A `tools/call` opens a call. A response or `notifications/cancelled` ends it. Cancellation here means cancellation was requested. A progress notification uses the last reported total if its own total is absent. Without a positive total there is no percentage. A final result is still required at 100%. No token differs from a requested update that never arrived. An absent update can also reflect an incomplete capture. Late messages after token reuse cannot be reliably disambiguated.
- Add `ts` or `timestamp` in nonnegative integer milliseconds or ISO date-time with a zone. Use one clock. Silence is measured against the largest valid event timestamp. Reversed times are flagged. Missing timestamps never trigger a wall-clock timer. A stall warns of a gap in the capture. It cannot determine whether the original tool stopped.
- Reports omit request arguments and result bodies but include tool names, IDs, tokens and stage messages. Inspect before sharing. The adapter does not modify the host UI or listen to other programs. Stop it by closing its input or removing the client's manual entry.

# 简体中文

本目录可独立运行。保留全部文件。网页需另行打开。

## 接入助手或使用命令行

需要 Node.js 20 或更新版本。完整解压适配器压缩包，打开解压目录。源码版进入 `adapter` 目录。以下使用 PowerShell 7 和 UTF-8。重定向请使用新文件名，以免覆盖已有文件。

```powershell
node main.cjs --help
Get-Content -Encoding utf8 example.jsonl | node main.cjs --analyze
Get-Content -Encoding utf8 example.jsonl | node main.cjs --follow --stall-ms 5000
node probe.cjs > trace.jsonl
```

在 macOS 的终端可用 `node main.cjs --analyze < example.jsonl`。把 `--analyze` 换为 `--follow` 可逐行获取更新，也可在 `node main.cjs --follow` 后逐行粘贴，每行回车。关闭标准输入结束。分析模式输出含 calls 和 events 的报告。跟随模式每次输出当前事件、匹配的调用及疑似停滞的调用起始行。命令参数 `--lang zh-CN` 切换帮助、错误、工具描述和通知文案。在客户端启动参数中保留它即可沿用。省略或无效时用英文。协议字段、状态码和用户消息保持原样。

`node probe.cjs > trace.jsonl` 用本机 Node 启动同目录服务，以两次并发调用分析合成记录，保存初始化后的实际收发消息和本机时间。若顺序或数量不符会以非零码退出。用网页导入生成的文件。请求 21 应先收到 12 次递增进度再完成，请求 22 无令牌，应为零次。短任务的多条消息可落在同一毫秒。

1. 在支持本机 stdio 的客户端中手动添加 `dahlia`，命令填 `node`，参数填解压后的 `main.cjs` 的完整路径。Windows 路径可用正斜杠。下面是常见格式，按客户端要求替换占位路径，保留其他配置。
2. 重新连接，确认可发现 `analyze_progress`。单独运行 `node main.cjs` 时会安静等待逐行协议消息。源码根目录可用 `node adapter/main.cjs`。
3. 将 `example.jsonl` 的内容作为 `jsonl` 字符串传入。客户端需要在外层请求 `params._meta.progressToken` 设置进度令牌。只在日志内或工具参数 `arguments` 中写令牌不会让客户端订阅进度。

```json
{"mcpServers":{"dahlia":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

可以逐行发送以下消息。第一行收到初始化结果后再继续。已初始化的连接仅用最后一行测试。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_progress","arguments":{"jsonl":"{\"jsonrpc\":\"2.0\",\"ts\":0,\"id\":7,\"method\":\"tools/call\",\"params\":{\"name\":\"catalog\",\"_meta\":{\"progressToken\":\"a\"}}}\n{\"jsonrpc\":\"2.0\",\"ts\":600,\"method\":\"notifications/progress\",\"params\":{\"progressToken\":\"a\",\"progress\":2,\"total\":2,\"message\":\"Indexed\"}}\n{\"jsonrpc\":\"2.0\",\"ts\":900,\"id\":7,\"result\":{\"content\":[]}}"},"_meta":{"progressToken":"demo"}}}
```

返回结果 3 前应有三条令牌为 demo、进度 1、2、3、总量 3 的通知。解析 `result.content[0].text` 可看到首条调用状态 complete、通知数 1、耗时 900 毫秒。删除外层 `_meta`，换一个请求编号重试，应得到相同报告且无进度通知。对照实际客户端协议日志与界面。短调用可能在界面刷新前结束。本地探针仅证明自身收到通知。

## 限制与隐私

- 支持 stdio 2025-11-25，可协商 2025-06-18 和 2025-03-26。无 HTTP、自动配置、外部依赖或网络访问。不以用户提供的路径读取文件。宿主可能记录或传输工具内容，建议仅使用合成或脱敏记录。
- 每份输入限 512 KiB 和 3,000 行，协议单行限 2 MiB。同时最多 8 次分析，每次最多 32 批。进度为实际处理的行数。请求 ID 和令牌使用安全整数或字符串，活跃令牌不可重用。名称、编号、令牌限 256 个 UTF-16 单元，消息限 1,024 个单元。
- 可选 `appendJsonl` 仅为本次请求追加记录，`throughLine` 截取从第一行到指定行的记录，`stallMs` 为 1 到 86400000 的整数，默认 10000。服务不跨请求记忆。混合输入保留错误行。全部无效返回工具错误，参数无效返回协议错误。
- 每份日志使用同一会话与同一时钟，按捕获顺序处理。`tools/call` 开始，响应或 `notifications/cancelled` 结束。取消表示观察到取消请求。已知总量会沿用，未知总量时不给出百分比。进度满格仍需等结果。缺失通知可能源于记录不完整。重复使用的令牌无法区分迟来的旧通知。
- `ts` 或 `timestamp` 使用非负整数毫秒或带时区的 ISO 时间。以记录中的最新有效时间判断静默，时间逆序会标记。无时间戳不估算耗时。静默只提示疑点，不能证明原工具停止。报告保留工具名、编号、令牌和阶段消息，省略参数和结果正文，分享前请检查。关闭标准输入或移除手动添加的配置即可停用。
