# LXNameLinen · 助手输入隐私替身

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


在本机审读准备交给助手的提示词，把重复出现的私人信息换成一致代称，再单独复制替换稿。

[English](README.md) · 0.1.1 · [MIT](LICENSE)

## 日常使用

双击 **LXNameLinen.html**，用较新的桌面版 Edge 或 Chrome 打开。无需联网、账号或 Node。首次显示英文及带标签的虚构示例。点右上角 **简体中文** 即可切换。

1. 选“新建草稿”，粘贴纯文本或打开不超过 200,000 字节的 UTF-8 .txt 文件。姓名和私人词语每行一个，页面会去掉词条首尾空白。
2. 选“预览替换结果”，点任一侧标记或用箭头核对。误判时选“仅此处保留原文”，也可以重新替换。若有遗漏，点“编辑草稿”补充词表。
3. 通读右栏，再选“复制替换稿”。若有保留项，程序会要求确认。完全没有替换时禁用复制。浏览器禁止自动复制时，可在选中的替换稿框中按 Ctrl+C 或 ⌘+C。
4. 保持当前页面打开。收到答复后点“还原答复”，粘贴答复，点“在本页还原”。只有当前预览仍在使用且完全一致的代称会还原。结果含原始信息，程序不会复制还原结果。

页面只读取你主动选择的文件。只有点击复制才请求写剪贴板，不读取剪贴板。操作系统可能保留剪贴板历史。对应关系仅在本页内存中。更新稿件会重新分配代称并清除旧答复，刷新或关闭会失去对应关系。网页仅尝试保存手动选择的语言。首次或无效偏好默认英文，存储不可用时仍可在本页切换。

## 命令行和 MCP

需要 Node.js 20 或更高版本，无需安装 npm 包。解压 `LXNameLinen-Adapter.zip`，在包含 `main.cjs` 的目录中打开终端。使用源码时先进入 `adapter` 目录。

**命令行**从标准输入读取 UTF-8。以下 PowerShell 示例仅用虚构数据。切勿将私人内容直接写在会保留历史的命令中。

```powershell
node main.cjs --help --lang zh-CN
'Write to kai@example.test' | node main.cjs mask
'{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}' | node main.cjs mask --json
```

普通模式仅输出处理后的文字。JSON 模式接受 text 和可选的 terms，返回文字和按出现次数统计的结果。两处相同姓名使用相同代称。

```json
{"text":"Hi [NAME_01], write to [EMAIL_01]. Thanks, [NAME_01].","counts":{"name":2,"email":1,"phone":0,"home":0}}
```

**手动接入 MCP**。仅使用可信本机客户端，并确保原文在提交给模型之前就已处理。若先将原文发给模型，再让它调用工具，隐私信息已经离开本机。客户端和终端可能自行记录输入。建议日常使用离线网页。

1. 在客户端手动新增本地 stdio 服务，名称填 LXNameLinen。程序填 `node`，若客户端找不到它，填 Node 可执行文件的绝对路径。
2. 第一个参数填解压后 `main.cjs` 的完整绝对路径。需要中文提示时依次增加 `--lang`、`zh-CN` 两个参数。无工作目录要求。不要加 mask，不用配置网址或账号。
3. 启动后查找 `mask_prompt`。源码目录也可用 `node adapter/main.cjs` 启动。无参数时进程等待协议输入。独立验证可在适配器目录运行 `node main.cjs`，逐行发送以下消息，每条请求等上一条应答。初始化通知没有应答。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"mask_prompt","arguments":{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}}}
```

最后一条响应中 `result.structuredContent` 应与上方 JSON 输出一致。客户端可从 `content[0].text` 读取相同 JSON。协议字段、代称和用户文字不随语言切换。命令行和 MCP 每次启动显式指定语言，默认或无效值为英文，不写配置。适配器不提供还原、映射表或剪贴板操作。每次调用独立编号。输入错误请检查类型与长度，复用同一服务重试。停用时从客户端移除该条目即可。

### 识别和限制

- 识别常见 ASCII 邮箱、含 7 至 15 位数字的电话样式和常见主目录前缀，例如 `/home/iris`、`/Users/iris` 和 Windows 盘符下的用户目录。下级文件夹和文件名仍可能可见。含空格的路径建议加引号。格式特殊、边界不清、日期和编号可能导致漏判或误判。
- 姓名需手动添加，按区分大小写的文字片段匹配，可能命中长词的一部分。重叠范围合并，避开原文已有代称，相同原文复用同一代称。工具不检测令牌、密码或其他凭据，不能保证匿名，无法撤回已发送的文字或拦截服务商隐藏加入的字段。
- 每份草稿或答复最多 50,000 个 UTF-16 码元，最多 100 个单行词条，每条至多 120 个码元。最多 12,000 个初始匹配，合并后不超过 1,000 处，还原后最多 200,000 个码元。MCP 每行或 CLI 单次输入上限 512 KiB。过长时分段处理，避免从私人信息中间截断。不能有空字符。
- 工具不访问网址、不读取文本所提及的路径、不发送文字、不记录载荷、不自动配置客户端。没有命中的内容原样保留。分享前请通读全文。

## 构建与复验

解压 `LXNameLinen-Source.zip`，在源码根目录执行以下命令。生成单页只用 Node 内置模块。只有浏览器测试需要另备 Playwright 和相应浏览器。详见[测试记录](docs/testing.md)。

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXNameLinen.html" msedge
node tests/browser.cjs "LXNameLinen.html" chrome
```

这是首版。以后升级前请先完成当前审读并保留旧版。回退时重新打开旧 HTML，或把客户端的启动参数改回旧版适配器路径。[权益说明](RIGHTS.md)。
