# LXRemarkWinnow · 生成代码注释精简

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


逐行检查 JavaScript 里的重复注释、复述代码的注释和局部过密的注释。自己决定保留或移除，下载一份修订副本，原文件保持不变。

[English](README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常使用

双击 **LXRemarkWinnow.html**，用近期桌面浏览器打开。无需安装 Node.js，也无需接入助手。首次打开为英文，点右上角 **简体中文** 即时切换。只在本机记住手动选择，偏好无效或存储不可用时下次仍以英文打开。切换不改文件名、代码或已有选择。

1. 可直接试用自带的示例。点 **打开文件** 选择 UTF-8 编码的 .js、.mjs 或 .cjs 文件，也可点 **粘贴代码** 输入已确认的 JavaScript 片段。粘贴可能改变换行格式，要求精确保留时请打开文件。
2. 点标记行或用左右按钮查看批注。选择 **保留** 或 **移除** 后自动转到下一条待确认建议。可以回看、改选和撤销。未处理的行默认保留。锁标记代表受保护的独占行注释。
3. **变更** 按原行号显示删除线和上下文。至少移除一行后，点击 **导出副本**，在浏览器下载记录中找到类似 `checkout.reviewed.js` 的文件。关闭前请导出，网页不会保存源码或选择记录。

可用 Tab 和回车操作。按住 Alt，再按左右方向键、K、R 或 Z，分别切换建议、保留、移除或撤销。部分系统可能占用快捷键。

## 判断依据与边界

- **重复注释** 会统一大小写、空白和句末句号后比较，列出出现次数和另一处行号。
- **复述代码** 会把注释与下一物理行的标识符拆词比较，支持驼峰和下划线。部分英文操作词还需与实际操作匹配，例如递增。
- **注释密集** 指以当前行为中心、前后各三行的范围内有至少三条可检查注释，到文件边界截断。全文件密度尺另计所有独占行注释，包括受保护行。最多合并为 48 段，琥珀色标明当前段。

仅检查独占一行的 `//` 注释，跳过行尾、块注释、字符串及模板。遇到常见许可、文档、任务、工具指令、原因说明等标记时，保护连续注释段。语言未知或词法边界存疑时只读，包括部分存在歧义的斜线表达式。本版限普通 JavaScript，不支持 JSX、TypeScript 或完整语法解析。自定义标记和自然语言仍可能误判或漏报，请复核含义并测试结果。工具无法判断作者或改变模型生成习惯。

上限为 200,000 个 UTF-16 单元、5,000 行，每行 4,096 个单元。不接受空字符。移除整行及其自身换行符，文件导出保留 UTF-8 BOM、其他行的空格和原始换行。网页仅处理主动选择或粘贴的内容，无需登录，不请求网络。

## 可选的本机助手接入

需要 Node.js 20 或更高版本。解压 **LXRemarkWinnow-Adapter.zip**，在解压目录运行 `node main.cjs --demo` 查看合成样例。手动添加本机 stdio 服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径，路径有空格也作为一个参数。源码目录的等效命令为 `node adapter/main.cjs`。启动后等待协议输入。停止使用时在客户端移除该项即可。

网页和服务彼此独立。服务默认英文，可在客户端另加 `--lang` 和 `zh-CN` 两个参数切换工具说明与提示，运行 `node main.cjs --lang zh-CN --help` 查看帮助。服务不写偏好文件，协议键名、信号值和源码不翻译。网页下载文件，服务只返回 JSON 中的建议或修订文本。服务不访问用户文件、不执行命令、不联网。助手客户端可能记录或外发输入，请自行核对其数据设置。

每条 UTF-8 JSON-RPC 消息单独一行，最多 4 MiB。先等初始化响应，再发初始化完成通知。只传源码，不能传文件路径。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_comments","arguments":{"language":"javascript","source":"// Load items\nloadItems();"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"trim_comments","arguments":{"language":"javascript","source":"// Load items\nloadItems();","selections":[{"line":1,"original":"// Load items"}]}}}
```

解析返回的 `result.content[0].text` 字符串。请求 3 给出第 1 行、信号 `echo` 和标识符 `loadItems`。请求 4 返回 `{"source":"loadItems();","removed":[1]}`。仅在逐项批准后重新传入完整源码、从 1 开始的行号和精确原文。原文含缩进及行尾空格，不含换行符和文件 BOM。服务会复算资格，重复或错配时拒绝整批。空选择保持原文，未知语言传 `unknown` 只读。

## 重建与测试

解压 **LXRemarkWinnow-Source.zip**，进入版本目录。运行 `node build.cjs` 离线重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 验证核心及协议。浏览器复测需另有 Playwright，详见[测试记录](docs/testing.md)。0.1.1 为本地首版，附[权利说明](RIGHTS.md)。
