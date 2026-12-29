# LXPactLinden · MCP 双通道结果兼容检查

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把一条工具返回值放进三种客户端视图，查看哪些正文和字段会遗漏，再按需生成带 JSON 文本后备的兼容草稿。

[English](README.md) · [适配器说明](adapter/README.md) · [验收记录](docs/testing.md)

## 日常检查

1. 用桌面浏览器双击打开 **LXPactLinden.html**。网页独立运行，无需安装 Node.js、登录或接入助手。首次显示英文，点右上角“简体中文”即可切换。输入、代码、样例数据和当前视图保持原样。
2. 首屏是合成示例。切换“仅文本”“仅结构化”“双通道”。仅文本能看到两段路线说明，仅结构化能看到路线对象，两者都看不到地图资源内容。点“载入示例”可重新试用。
3. 点“打开 JSON”选择 UTF-8 文件并自动检查，或把原始数据粘贴到左栏后点“检查结果”。也可按 Ctrl 或 Command 加 Enter。出错时保留输入，按提示修改后重试。
4. 点“生成草稿”，检查右侧副本后选择“复制 JSON”或“保存 JSON”。剪贴板被禁用时可手动选中复制。请另存新文件。“返回检查”保留当前视图。网页不会写回原文件。

页面仅在本机记住手动选择的语言。无效偏好回退英文，存储受限时仅本次选择有效。页面不联网、不上传、不写入记录。刷新或关闭前请保存需要的内容。剪贴板和下载由浏览器管理。

## 怎样看结果

每个内容块和整个结构化对象各算一项。索引从 0 开始。文本按 UTF-8 字节计数，对象与非文本块按紧凑 JSON 计数，可见字节不含协议外壳。检查结果标记空白、重复、等价 JSON、非文本、缺少通道及工具错误。只有结构化对象时会提示缺少 content 数组。

[2025-11-25 版 MCP 工具规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools)建议提供序列化的 JSON 文本后备。缺少后备表示兼容风险。程序会解析完整文本块，忽略对象键顺序和排版空白，保留数组顺序和类型差异。草稿按原顺序保留正文，只有在缺少等价 JSON 时才追加一个文本块。重新处理同一草稿不会重复添加，原有重复内容也不会被删除。

仅结构化客户端仍可能遗漏正文。程序不会把正文合并到对象中，也不验证 outputSchema。三种视图只能模拟筛选，不能判断某个宿主的真实行为、重放事件或恢复已丢失的会话历史。

## 命令行和接入助手

只有这两种方式需要 Node.js 20 或更高版本。解压 **LXPactLinden-Adapter.zip**，保留目录内全部文件。从源码使用时进入 `adapter` 目录。把下面的内容另存为 UTF-8 文件 `result.json`。

```json
{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}
```

在同一目录的 Windows 命令提示符或 macOS 终端执行以下命令。重定向会覆盖已有文件，输出请用新文件名。PowerShell 7 可用 `Get-Content -Raw -Encoding utf8 result.json | node main.cjs check`。

```sh
node main.cjs --help
node main.cjs check < result.json
node main.cjs draft < result.json > new-draft.json
node main.cjs --lang zh-CN --help
```

`check` 输出检查报告，`draft` 输出兼容副本。要接入助手，请在支持 MCP 2025-11-25 的客户端中添加本地 **stdio** 服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径，不加子命令。源码根目录下等价的启动命令为 `node adapter/main.cjs`。需要中文时，再依次添加两个参数 `--lang` 和 `zh-CN`。适配器默认英文，语言参数只改变当前进程的帮助、工具说明和错误提示。机器输出的字段名、状态码和输入内容不翻译。网页语言与适配器相互独立。

重连后调用 **inspect_result** 检查或 **draft_result** 转换。唯一参数 **record** 直接传入上面的对象。适配器只读标准输入，不接受文件路径，不写入配置或日志。接入的助手可能另有留存和联网行为。请只传递允许分享的数据。要停用服务可移除客户端中的对应条目。

手动验证时执行 `node main.cjs`，等待输入属于正常现象。逐行发送以下内容，收到初始化响应后再发送第二行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_result","arguments":{"record":{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"draft_result","arguments":{"record":{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}}}}
```

应收到 ID 为 1、2、3、4 的响应，通知行不返回。第 3 项的 `result.structuredContent.fallback` 为 `missing`，三种视图分别保留 6、13、19 字节。第 4 项的 `result.structuredContent` 如下，`result.content[0].text` 是它的 JSON 序列化文本。

```json
{"content":[{"type":"text","text":"Gate 4"},{"type":"text","text":"{\"open\":true}"}],"structuredContent":{"open":true}}
```

## 限制与复测

- 每次处理一条 CallToolResult 或带字符串或安全整数 ID 的 JSON-RPC 2.0 成功响应。结构化内容只支持对象。工具错误标志可以保留，协议错误、批量响应和流式片段不支持。
- 记录最大 256 KiB、最多 300 个块、嵌套 48 层。MCP 每行最大 512 KiB。重复键、无法安全往返的数值和超出上限的草稿会被拒绝。需要精确保留的大整数请使用字符串。
- 副本保留响应 ID 和显式错误标志，不含非文本块、注解、协议元数据和扩展字段。结构化对象内含 `_meta` 时隐藏该对象并停止生成草稿。不解析媒体载荷。正文中的字面文本、字符串内嵌 JSON 和普通业务字段不自动脱敏，请检查后再分享。没有有效正文或对象时无法导出。
- 0.1.1 为首版，没有自动安装或迁移。需要回退时使用保留的原件。
- 在源码根目录运行 `node build.cjs` 重建单文件网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 复测。浏览器验收另需测试环境提供 Playwright。已在 Windows 桌面 Chrome 和 Edge 上测试，未实测 macOS。
