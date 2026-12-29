# LXTraceDahlia · MCP 进度通知观察台

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


按调用查看并发工具的进度、阶段消息与静默时间。网页用来复盘已有记录。适配器能独立分析，也能通过 MCP 向调用方实际发送进度。网页不会接管其他客户端。

[English](README.md) · [测试记录](docs/testing.md)

## 双击查看

1. 双击 `LXTraceDahlia.html`，桌面浏览器即可离线使用。首次默认英文，右上角点“简体中文”。仅明确的语言选择保存在本机，存储不可用时仍可切换。源码版先在项目根目录执行 `node build.cjs` 生成相同文件。
2. 首屏是五路合成示例。点“回放”或拖动滑块逐行查看。点轨道看阶段与间隔，点事件看原始行。“异常”可定位停滞、缺失、重复值、倒退和无归属事件。
3. 点“添加事件”，粘贴下面三行或选择 UTF-8 文件，再点“分析”。首次替换示例，此后默认追加。可以调节停滞阈值。“导出报告”保存到当前回放位置为止的全部调用，日志筛选不影响导出。请保留原文件以便再次回放。

```jsonl
{"jsonrpc":"2.0","ts":0,"id":7,"method":"tools/call","params":{"name":"catalog","_meta":{"progressToken":"a"}}}
{"jsonrpc":"2.0","ts":600,"method":"notifications/progress","params":{"progressToken":"a","progress":2,"total":2,"message":"Indexed"}}
{"jsonrpc":"2.0","ts":900,"id":7,"result":{"content":[]}}
```

网页不需要额外权限。关闭或刷新后记录不保留。界面时间从首个有效时间戳起算，回放速度仅用于查看，斜纹表示无法确定百分比。折线图按通知顺序排列。原始数据和 JSON 字段不会随语言改变。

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

## 从源码复验

Node.js 20+ 可直接执行 `node build.cjs`、`node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`。桌面浏览器测试还需要本机 Playwright 和浏览器。详见[测试说明](docs/testing.md)。

MIT © 2026 xytlx。
