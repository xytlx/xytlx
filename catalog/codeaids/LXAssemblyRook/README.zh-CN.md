# LXAssemblyRook · 差异逐行评注交接

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把评注固定到改动前或改动后的具体行，记录回复和处理状态。交给助手时，清单保留文件名、行号、原文和相邻行。收到新版差异后可再次核对。

[English](README.md) · 0.1.1 · [MIT 许可](LICENSE)

## 日常使用

1. 双击 `LXAssemblyRook.html`，直接在桌面浏览器中离线使用。无需安装、账号、终端或 Node.js。首屏是虚构示例。点 **简体中文**，再点 **打开差异**，选择 UTF-8 文件或粘贴统一差异。
2. 点击旧侧或新侧行号。多行可沿同一侧行号拖选，或按住 Shift 再点结束行。写下意见后点 **添加评注**，也可按 Ctrl / ⌘ + 回车。右边的讨论可定位、答复、标为已解决和重新打开。
3. **交接清单** 可以预览、复制或下载 Markdown 和 JSON，只将待解决项交给助手处理。**保存审阅** 会另存含完整差异与讨论的 JSON，之后用 **打开差异** 重新打开。关闭前请检查下载结果。

点 **换版核对** 载入新差异。工具比对两侧路径、选中侧、行号、行类型、原文、末尾换行标记和块内紧邻行。任何一处不符，保留旧摘录并单列待重绑。点开讨论，选择 **重绑**，重选正确的行并确认。相同位置的重复代码及邻行可能完全一致，仍需人工核对语义。换版前建议留存原审阅。

英文首启，仅提供 English 和简体中文。只有明确选过的语言会在本机记忆，存储不可用时本次切换仍生效，失效时回到英文。浏览器的文件选择框跟随浏览器设置。切换语言不会翻译用户代码与评注，Markdown 的标题与状态随界面切换，JSON 字段保持固定。网页不读取仓库、不联网、不应用补丁、不自动发送。分享前检查代码、意见和摘录是否允许公开。

## 可选的助手接入

仅在需要助手通过 MCP 调用时，解压 `LXAssemblyRook-Adapter.zip` 并准备 Node.js 20 或更高版本。在支持 MCP stdio 的客户端手动新增本机服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。中文输出可再添加两个参数 `--lang`、`zh-CN`。服务默认英文，与网页偏好相互独立。客户端可能自行把内容传至云端，请确认其设置。

在源码目录运行 `node adapter/main.cjs`，或在适配器解压目录运行 `node main.cjs`。按顺序逐行输入以下消息，第一行收到响应后再发第二行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_handoff","arguments":{"diff":"--- a/a.txt\n+++ b/a.txt\n@@ -1 +1,2 @@\n a\n+second\n","threads":[{"path":"a.txt","side":"new","start":2,"text":"Explain this addition."}]}}}
```

协商版本为 2025-11-25，工具为 `list_diff` 和 `review_handoff`。第 3 号响应返回 Markdown 与结构化清单，`summary` 为 `{"open":1,"resolved":0,"rebind":0}`，待解决项位于新侧第 2 行，原文为 `second`，上一行为 `a`。可把网页保存的 `diff` 与 `threads` 原样作为参数。换版时保留 `anchor`，缺少该字段会按新评注处理。所有输入都应作为外部数据核实。单次转换可将审阅 JSON 通过标准输入交给 `node adapter/main.cjs --review`。详见[适配器说明](adapter/README.md)。

## 适用范围与验证

支持带 `---`、`+++` 和完整 `@@` 差异块的双侧文本。自动去掉配对的 Git a/ 和 b/ 前缀。路径须为正斜杠相对路径，最长 512 字符。拒绝绝对路径、上级路径、单侧重名文件、合并差异、二进制和仅含元数据的改动。行号从 1 开始，每次在同块同侧选 1–40 行，不推断省略的内容。

最多 40 万差异字符、8000 个拆分行、每行 2500 字符、100 个文件、80 条讨论。每条最多 30 个回复，每条消息最多 2000 字符，讨论序列化后累计不超过 60 万字符。按 UTF-16 码元计数。文件和单条协议消息上限 4 MiB。

源码目录执行 `node build.cjs` 重建单文件网页，`node --test tests/core.cjs tests/adapter.cjs` 复测核心和实际服务进程。已在 Windows 的 Chrome 和 Edge 验证，未在 macOS 真机验证。详见[测试说明](docs/testing.md)和[权利说明](RIGHTS.md)。
