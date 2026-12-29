# LXLogDuplex 0.1.1 · 工具调用记忆补全

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


将保留下来的工具调用、返回结果与消息按调用 ID 重新配对，列出缺失和矛盾之处，导出可复核的会话副本。[English](README.md)

## 日常使用

双击 **LXLogDuplex.html**，在现代桌面浏览器中打开。无需安装、登录、联网或运行 Node.js。首次使用为英文，右上角点“简体中文”即可切换。程序仅尝试在本机保存你明确选择的语言。存储不可用时，切换在当前页面内仍生效。

1. 首屏为里斯本行程合成示例。点“待核对”可查看缺少结果、返回冲突和孤立结果。点“导入 JSON”，粘贴下方例子或选择 UTF-8 文件，再点“开始配对”。两份文件也可分别提供消息数组和事件数组。
2. 点选一行查看参数、返回和原始位置。“原始数据”只读，“编辑输入”将内容复制到输入框。“重建记录”显示整理后的消息顺序。
3. “导出报告”会通过浏览器下载 `LXLogDuplex-report.json`。其中保留原始数据，分享前请检查敏感内容。页面关闭后不能恢复草稿。

```json
{"messages":[{"role":"user","content":"Find a map"},{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"find_map","arguments":"{}"}}]}],"events":[{"role":"tool","tool_call_id":"c1","content":"Map 3"}]}
```

## 配对依据与限制

- 每次提供一段有序会话。支持 `messages` 和可选 `events` 数组，网页也接受单独的消息数组。每条用户消息开始新回合，从 1 起算，此前消息属于回合 0。
- 支持 Chat Completions 的函数调用格式。助手消息的 `tool_calls` 内含字符串 ID、函数名与对象参数，参数也可写成 JSON 对象字符串。工具消息包含 `role: "tool"`、`tool_call_id` 和文本或文本片段数组 `content`。ID 长度 1 至 256，区分大小写，不允许首尾空白或控制字符。
- 外部返回可直接使用工具消息，或使用 `{"type":"tool_result","tool_call_id":"c1","content":"Map 3","turn":1}`。同一 ID 出现在多个回合时，外部返回要明确标注数字 `turn` 或助手消息下标 `message_index`。内嵌返回不跨用户回合。
- 如调用也散落在外，需保留对应的助手消息，如 `{"role":"assistant","content":null}`。可在 events 中加入 `{"type":"tool_call","id":"c1","message_index":1,"function":{"name":"find_map","arguments":"{}"}}`，这里的 1 指第二条消息。已有的调用不要再填。缺少可靠位置、重复或冲突时不自动配对。
- 报告包含解析后的原始数据 `source`、重建记录 `messages`、配对 `pairs`、未解决分组 `unresolved` 和汇总 `summary`。来源下标从 0 起算。唯一且有明确位置的外部调用按事件顺序追加，确认的返回按调用顺序放到助手消息后。未配对的调用声明可能仍在副本中，未配对的结果和异常记录可回查原始数据。复用前务必检查待核对项。
- 配对只表示 ID 证据一致。程序不验证工具是否真正执行，不补写遗失内容，不跨会话拼接，也不回写数据库。单次输入或整行协议最多 1 MiB，消息、内嵌调用和事件总计最多 5000 条，JSON 容器最多 40 层。同一对象内的键不能重复。数字使用 JavaScript 精度，精确小数和大整数请用字符串。

## 接入助手

仅在需要让助手调用时解压 **LXLogDuplex-Adapter.zip**，使用 Node.js 20 或更高版本。在支持本地 MCP stdio 的客户端手动添加服务，命令为 `node`，第一项参数填解压后 `main.cjs` 的绝对路径。下方是常见配置示意，请替换占位内容。工具不会自动配置客户端。

```json
{"mcpServers":{"LXLogDuplex":{"command":"node","args":["<main.cjs 的绝对路径>","--lang","zh-CN"]}}}
```

在源码根目录启动用 `node adapter/main.cjs`，在适配器解压目录用 `node main.cjs`。启动后等待标准输入，每行一条 JSON-RPC。仅协商 2025-11-25。手动核验时逐行发送下列消息，先等初始化响应，再发送第二行通知。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"rebuild_transcript","arguments":{"messages":[{"role":"user","content":"Find a map"},{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"find_map","arguments":"{}"}}]}],"events":[{"role":"tool","tool_call_id":"c1","content":"Map 3"}]}}}
```

第 3 号请求返回的 `result.structuredContent.summary` 为 `{"turns":1,"matched":1,"unresolved":0}`，`messages[2].content` 为 `Map 3`。文本内容也提供同一报告的 JSON。单次命令行处理可用 `node main.cjs --stdin`，从标准输入送入第一节的 JSON 对象，再结束输入流。用 `node main.cjs --lang zh-CN --help` 查看中文帮助。

网页语言与适配器独立。命令行默认英文，`--lang zh-CN` 只切换帮助、描述和提示。输出字段与原因代码始终保持英文，原始文字不翻译。服务不读路径、不写文件、不联网、不运行记录中的工具。接入的助手可能自行将内容发送给模型服务，请先用合成数据测试，并把日志中的文字当作不可信数据。

## 源码和验证

源码根目录运行 `node build.cjs` 可重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 可复测配对和协议。浏览器测试另需已有的 Playwright 与 Chrome 或 Edge。详见[测试记录](docs/testing.md)、[权利说明](RIGHTS.md)和 [MIT 许可](LICENSE)。
