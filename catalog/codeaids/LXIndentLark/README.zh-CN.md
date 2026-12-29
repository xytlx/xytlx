# LXIndentLark · 代码片段缩进适配

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把新代码粘到另一种缩进风格的文件时，选一行作为参照，预览嵌套层级，再只复制调整过的片段。

[English](README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常使用

双击 **LXIndentLark.html**，用新版桌面浏览器打开。这里不需要安装 Node.js、启动服务或连接助手。首次打开显示英文，可点右上角 **简体中文**。先试标有“示例”的三组代码，或点“清空输入”。

1. 把插入位置附近的代码粘到“目标代码”，也可点文件夹打开 UTF-8 文本。点击插入位置的下一行，或在“参照行”输入它的行号。
2. 粘贴“新片段”。“上下文”里的蓝色行是即将插入的内容。切至“仅片段”可单独核对。行首的点和箭头分别代表空格和制表符，只在界面显示。
3. 点“复制片段”。若剪贴板不可用，按 Ctrl+C 或 ⌘C 复制已选中的结果。下载按钮将结果保存为 `snippet.txt`，不会写回目标文件。

“自动”沿用参照行的缩进。层级尺的数字指定绝对层级，0 表示顶层。空行先向上、再向下寻找缩进。只有空格或制表符的参照行直接沿用其缩进。空目标默认从顶层开始。“缩进设置”可指定目标方式和两端步长。

## 判断规则和限制

工具先找到片段非空行的共同缩进，再按相对层级映射。空格步长按不同缩进宽度间的差值估计。制表符每个算一级。跳级、对齐空格、目标混排都可能导致误判，必要时请手动指定步长和层级。

核心只调整非空行开头的普通空格和制表符，保持正文、行尾空格、纯空白行和换行。浏览器编辑框、系统剪贴板或编辑器可能统一换行。需要保留混合换行时，请从 UTF-8 文件导入，未经编辑直接下载，或使用适配器。

片段为空、混排、不能按步长整除、疑似多行文本时，工具可能保留原文并停用复制。请把字面量与普通代码分开，或检查原步长。它不执行代码，也不完整解析语法，可能漏判或误报。粘贴前请核对字符串、注释、依赖缩进的结构及编辑器自动排版设置。

网页不联网，只读取主动选择的文件，每个文件最多 256 KiB。仅在明确点击语言按钮后保留本机偏好，偏好无效时回退英文，存储不可用时仍可切换。切换不改输入和工作状态。代码不会持久保存，请在关闭或刷新前取走结果。

## 可选的助手接入

需要 Node.js 20 或更高版本。完整解压 **LXIndentLark-Adapter.zip**。在支持 MCP 的客户端手动添加本地 stdio 服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。使用源码时等效于 `node adapter/main.cjs`。以下示例适用于使用这种配置结构的客户端，请替换路径，Windows 可用正斜杠。

~~~json
{"mcpServers":{"LXIndentLark":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
~~~

通过客户端启动后，确认工具列表中有 `match_indent`。服务默认英文，可在参数列表末尾追加 `"--lang","zh-CN"`。此参数与网页的语言偏好独立，只影响工具说明、警告、错误和帮助。协议键名、代码文本不变。适配器不读文件路径、不修改配置、不联网。助手客户端本身如何使用代码需另行确认。

### 复核请求与返回

在解压目录运行 `node main.cjs` 后，程序会安静等待标准输入。每行发送一个 UTF-8 JSON-RPC 消息。等待初始化响应后再发送就绪通知，接着发现和调用工具。支持 2025-11-25 和 `ping`。关闭标准输入即可结束。

~~~json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"match_indent","arguments":{"target":"a\n  b","line":2,"snippet":"if ok:\n    go()"}}}
~~~

最后一条响应的 `result.structuredContent` 如下，首个文本内容也包含同一结果的 JSON 字符串。第二行原本已有四个空格，因此实际只改动第一行。

~~~json
{"code":"  if ok:\n    go()","analysis":{"line":2,"anchorLine":2,"level":1,"changed":1,"source":{"style":"spaces","step":4,"base":0},"target":{"style":"spaces","step":2,"mixed":false,"inferredStep":2}},"warnings":[],"protected":false}
~~~

必填 `target` 和 `snippet` 为字符串。`line` 从 1 起，默认 1。选填 `style` 为 `spaces` 或 `tabs`，`level` 为 0–32 的绝对层级，`step` 和 `sourceStep` 分别是目标和片段每级 1–8 个空格。省略时自动判断。

使用 `code` 前请核对 `analysis`、`warnings` 和 `protected`。受保护时返回原片段，目标有歧义时仍可能返回建议。工具输入无效时会返回 `isError`。每份输入最多 65,536 个 UTF-16 单位、2,000 行，每行缩进最多 1,024 个字符。输出最多 262,144 个 UTF-16 单位。每条请求最多 1 MiB。拒绝 NUL 与无效 Unicode。

### 单次命令行转换

在解压目录运行 `node main.cjs --lang zh-CN --help` 查看帮助。使用 `--match` 从标准输入传入一个参数对象，结束输入后返回 JSON。PowerShell 示例

~~~powershell
'{"target":"a\n  b","line":2,"snippet":"if ok:\n    go()"}' | node main.cjs --match
~~~

停用时在客户端移除服务条目，保留或移走解压目录即可。未安装后台服务。回退时换回原来的网页文件和适配器路径。

## 复测

0.1.1 版的源码包是 **LXIndentLark-Source.zip**，校验表为 **SHA256SUMS.txt**。在源码根目录用 Node 内建模块重建网页并测试

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
~~~

浏览器自动化还需单独可用的 Playwright 和对应浏览器。具体环境见[测试记录](docs/testing.md)和[权益说明](RIGHTS.md)。
