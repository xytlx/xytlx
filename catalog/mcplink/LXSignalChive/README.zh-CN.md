# LXSignalChive · MCP 启动握手逐步诊断

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


从一段已脱敏的双向记录中定位第一处握手异常，按行核对客户端与服务端的消息。[English](README.md)

## 日常使用

1. 双击 **LXSignalChive.html**，在桌面浏览器中打开。无需安装 Node 或连接服务。首次显示英文，在右上角点 **简体中文**。默认示例有意让第 4 行的字符串 ID 与第 1 行的数字 ID 不一致。
2. 切换示例，或选择 **打开文件**。要自行输入，点 **粘贴或编辑**，粘贴脱敏记录后点 **分析记录**，也可按 Ctrl+Enter 或 Command+Enter。
3. 单击箭头或原文行可以互相定位。用上一步、播放、下一步逐条查看。点 **查看建议** 核对修正示例。**导出 JSON** 仅下载诊断，不保存原文。关闭前请自行保留原始记录。

网页只在本机保存明确选择的语言，禁用存储时仅本次切换有效。输入仍显示在编辑区，请先移除令牌、账号、姓名和私人路径。网页不会联网，只读取主动选择的文件。

## 输入示例

每份记录只包含一次启动，每行一条消息。客户端可用 `C>`、`stdin:`、`client:` 或 `->` 标记，服务端标准输出可用 `S>`、`stdout:`、`server:` 或 `<-` 标记，独立日志用 `stderr:`。空行参与行号计算。使用 UTF-8，最多 256 KiB、500 行、每行 64 KiB。请求 ID 支持字符串和安全整数。脱敏时应保留类型及对应关系。

```text
C> {"jsonrpc":"2.0","id":7,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Orbit","version":"1.0"}}}
S> {"jsonrpc":"2.0","id":7,"result":{"protocolVersion":"2025-11-25","capabilities":{"tools":{}},"serverInfo":{"name":"Delta","version":"1.2"}}}
C> {"jsonrpc":"2.0","method":"notifications/initialized"}
C> {"jsonrpc":"2.0","id":8,"method":"tools/list"}
S> {"jsonrpc":"2.0","id":8,"result":{"tools":[]}}
```

原样分析得到 `status = "ok"`。只把第二行的数字 `7` 改成字符串 `"7"`，报告会给出 `id_type`，错误行 2，关联行 1。

## 接入助手或使用命令行

需要 Node.js 20 或更高版本。将 **LXSignalChive-Adapter.zip** 整包解压。使用源码时进入 **adapter** 目录。无需安装依赖。将上面的记录保存为同目录的 UTF-8 文件 `sample.txt`，用 PowerShell 7 运行以下命令。

```powershell
node main.cjs --help
Get-Content -LiteralPath ./sample.txt -Raw -Encoding utf8 | node main.cjs --analyze --lang zh-CN
```

在 POSIX 终端中使用 `node main.cjs --analyze < sample.txt`。命令行从标准输入读取文本，分析成功返回 JSON，退出码为 0，即使记录中确有错误。输入无效或超限返回 2。网页与适配器的偏好相互独立。`--lang zh-CN` 或 `--lang en` 仅控制本次输出，`node main.cjs --set-lang zh-CN` 或 `node main.cjs --set-lang en` 在程序旁的 `.lx-language` 保存选择。无效偏好或首次启动默认英文。只读目录用单次参数。报告中的协议名称、代码与字段名保持不变。

1. 在另一台可正常工作的 MCP 客户端或另一正常会话中添加本地 stdio 服务。可执行程序选 node，首个参数填写解压后的 main.cjs 绝对路径。若客户端找不到 Node，请填写 Node 可执行文件的绝对路径。
2. 以下适用于支持 `mcpServers` 的客户端。替换路径后将对应条目合入原配置。Windows 的 JSON 路径可用正斜杠。将 en 改成 zh-CN 可切换工具描述和诊断语言。其他客户端按其界面填写相同命令和参数。
3. 重连后选择 `diagnose_handshake`，仅传入字符串参数 `transcript`。传入脱敏内容，不能传文件路径。助手和宿主可能留存其收到的信息。

```json
{
  "mcpServers": {
    "LXSignalChive": {
      "command": "node",
      "args": ["ABSOLUTE_PATH_TO_EXTRACTED_FOLDER/main.cjs", "--lang", "en"]
    }
  }
}
```

从源码根目录运行 `node adapter/main.cjs`，或在适配器解压目录运行 `node main.cjs`。启动后会静默等待输入，每行一条 UTF-8 JSON-RPC，外层每行最多 2 MiB。适配器协商版本为 2025-11-25，客户端若不支持该版本应断开。下面四行可用于复核。先发送第一行，收到初始化响应后再依次发送其余行。外层消息不加方向前缀。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"diagnose_handshake","arguments":{"transcript":"C> {\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2025-11-25\",\"clientInfo\":{\"name\":\"Demo\",\"version\":\"1\"},\"capabilities\":{}}}\nS> Welcome"}}}
```

应收到 ID 为 1、2、3 的三条响应。第 3 条中 `result.isError = false` 表示分析执行成功，`result.structuredContent.first.code = "stdout"` 和 `line = 2` 表示第 2 行混入了日志。`content[0].text` 也包含 JSON 报告。工具参数无效会返回 isError，未知方法或工具返回 JSON-RPC 错误。

## 诊断边界

检查初始化、ID 类型和对应关系、常见能力结构、就绪通知及出现的首个 tools/list，双向 ping 分开跟踪。优先给出首个确定错误，其次为证据不足、警告。未见响应无法证明进程崩溃。协商版本变化或本地未收录时需向双方核实。本地对照版本为 2025-11-25、2025-06-18、2025-03-26、2024-11-05。

报告只输出固定诊断、行号、消息类别和方向、ID 类型、已知版本、工具能力及合成示例，省略原始内容、ID 值、端点名称与日志。程序不负责自动脱敏、完整协议校验、抓包、认证、远程连接、启动待查进程、排查 PATH、修复配置或验证工具执行结果。

## 源码和复测

对照 **SHA256SUMS.txt** 校验文件。解压 **LXSignalChive-Source.zip**，在根目录运行 `node build.cjs` 重建单文件网页。运行 `node --test tests/core.cjs tests/adapter.cjs` 复测。另见[浏览器检查](docs/testing.md)。0.1.1 为首版，移除手动添加的客户端条目和解压文件即可停用。[MIT](LICENSE) · [权益说明](RIGHTS.md)
