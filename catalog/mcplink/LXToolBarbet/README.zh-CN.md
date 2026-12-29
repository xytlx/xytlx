# LXToolBarbet 0.1.1 · MCP 参数说明对齐器

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把 Python 文档字符串与已有 MCP 工具定义逐项对照。只补自己采纳的空说明，原有说明、类型、必填项和扩展字段都会保留。

[English](README.md) · [测试记录](docs/testing.md) · [权益说明](RIGHTS.md)

## 日常使用

1. 在桌面版 Edge 或 Chrome 中双击打开 **LXToolBarbet.html**。首次使用为英文，点击右上角「简体中文」。浏览器允许时会在本机记住选择。偏好无效时回到英文，存储不可用时仍可在本次会话切换。
2. 先试示例。采纳 `species`，在 `observed_after` 旁点击「映射」，选择第 8 行的 `since`。核对 `radius` 的米与千米冲突，已有说明会保留。
3. 点击「预览并导出」，切换「工具 JSON」「变更」「未解决」，分别下载或复制。未选择任何说明时，网页可导出原工具。按 Esc 返回后可撤销采纳。
4. 处理自己的数据时，先清空示例。左页「文档字符串」粘贴单个函数的说明，切换到「工具 JSON」粘贴从 `tools/list` 取出的单个工具。也可在当前选项卡打开 UTF-8 文件，每个文件最多 1 MiB。点击「比对」或按 Ctrl/⌘ + Enter。点击行号可以定位来源。编辑后可以恢复上次比对，或重新比对并重选。

网页可独立离线使用，无需安装运行库、登录或接入助手。工作内容仅在本标签页内存中，重载或关闭前请另存结果。页面不会执行 Python、联网、覆盖源文件或直接更新正在运行的服务器。切换语言只翻译界面，原始输入、文件名、JSON 键、报告原因代码和参数内容都保持原样。

## 在命令行中使用

需要 Node.js 20 或更高版本。解压 **LXToolBarbet-Adapter.zip** 后保留全部文件，在解压目录打开终端。若使用源码包，请进入 `adapter` 子目录。无须安装 npm 依赖。

运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。把下面内容保存为 UTF-8 的 `request.json`。在使用 UTF-8 管道的 PowerShell 中执行 `Get-Content -Raw -Encoding utf8 request.json | node main.cjs --cli --lang zh-CN`。在 macOS 终端可执行 `node main.cjs --cli --lang zh-CN < request.json`。标准输出是 JSON，失败时诊断写入标准错误，退出码为 1。

```json
{"docstring":"Args:\n    topic: Search subject.\n    limit: Result count.","tool":{"name":"find","inputSchema":{"type":"object","properties":{"topic":{"type":"string"},"limit":{"type":"integer","description":"Maximum hits."}},"required":["topic"]}},"accept":[{"target":"topic","line":2}]}
```

## 手动接入助手

在支持本地 MCP stdio 的客户端添加服务器，命令填 `node`，第一个参数填解压出的 `main.cjs` **绝对路径**。从源码根目录启动的等效命令是 `node adapter/main.cjs`。工具无需网络端口或令牌。下例适用于采用 `mcpServers` 的客户端。替换示意路径，将该条目合并到已有设置中。命令行默认英文，可用客户端启动参数保留中文选择。语言只影响帮助、工具说明与提示。

```json
{
  "mcpServers": {
    "barbet": {
      "command": "node",
      "args": ["C:/Tools/LXToolBarbet/main.cjs", "--lang", "zh-CN"]
    }
  }
}
```

重新连接，确认出现 **align_descriptions**。第一次调用只传 `docstring` 和 `tool`，查看 `entries`、`suggestions` 和 `unresolved`。再次提交相同输入，附上明确选定的 `accept` 列表。每项指定目标属性名 `target` 和原文起始行号 `line`。从 1 起算，空行也计数。每个目标和来源行各限用一次。助手可以自行传入选择，使用前请复核。

在解压目录运行 `node main.cjs` 后，进程会等待输入。在终端逐行发送以下消息，收到初始化响应后再发第二行。使用 2025-11-25 版协议。

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"align_descriptions","arguments":{"docstring":"Args:\n    topic: Search subject.\n    limit: Result count.","tool":{"name":"find","inputSchema":{"type":"object","properties":{"topic":{"type":"string"},"limit":{"type":"integer","description":"Maximum hits."}},"required":["topic"]}},"accept":[{"target":"topic","line":2}]}}}
```

请求 3 的 `result.structuredContent.tool.inputSchema.properties.topic.description` 应为 `Search subject.`。已有的 `limit` 说明仍为 `Maximum hits.`，报告中标记 `conflict`。相同 JSON 也会返回到 `content[0].text`。CLI 直接返回数据对象。省略 `accept` 或传空数组只预览，没有修订版 `tool`。格式错误返回协议错误，内容错误返回 `isError: true`。选择不合法时整组拒绝。

## 限制与隐私

- 支持单段文档字符串，可带三引号。Google 使用 `Args:` 下的 `name (type): text`，reStructuredText 使用 `:param name: text` 或带类型的形式，NumPy 使用 `Parameters` 和短划线下划线，每项一行参数名，说明缩进。更深缩进的续行用空格连接，匹配时去掉参数名前的星号。请核对识别结果。程序不解析完整 Python 语法、表达式、转义或嵌套标记。
- 单个工具应有非空 `name`，`inputSchema.type` 为 `object`，`properties` 是对象。仅处理顶层对象形式的属性，参数名区分大小写。空白字符串可补齐，非空说明锁定。不展开引用、不改子字段、不转换单位，未做全量 JSON Schema 验证。JSON 排版、数值写法和键顺序可能变化。
- 文档限 65,536 个 UTF-16 码元，紧凑工具 JSON 限 262,144 个。条目和属性各限 256 个，名称限 256 个码元。JSON 嵌套最多 48 层。单次 CLI 输入或单条协议消息最多 1 MiB。拒绝重复 JSON 键、不安全整数、负零和无法保留精度的小数。
- 适配器只读标准输入，不按请求读取本机路径，不写文件，不自动配置客户端。助手客户端可能保留或传输输入和输出，只向它提供你有权分享的内容。返回的文档按数据处理。关闭标准输入或断开连接即可停用，从客户端删除该条目可取消接入。

## 源码与复测

解压 **LXToolBarbet-Source.zip**，在项目根目录运行 `node build.cjs` 重建单文件网页。运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`，桌面浏览器测试另需 Playwright，详见[测试记录](docs/testing.md)。使用前可对照 **SHA256SUMS.txt** 核对三个附件，保留原始工具定义便于回退。

MIT © 2026 xytlx。
