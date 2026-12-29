# LXRecallFresco 0.1.1 · 压缩摘要与原话回查

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把自己写的摘要连到一段或多段原话。核实时，按条展开对应片段。分享时，可以只导出摘要。

[English](README.md) · [实测记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常使用

双击 **LXRecallFresco.html**，使用新版桌面 Chrome 或 Edge 打开。无需安装、联网、账号或 Node。只有接入助手时才需要 **LXRecallFresco-Adapter.zip**。**LXRecallFresco-Source.zip** 包含源码、文档与测试。SHA256SUMS.txt 可核对以上三个文件。

1. 首次使用为英文。点右上角“简体中文”，再点“载入示例”可打开中文合成记录。选中摘要后点“引文”，可调整上下文、定位原文或只复制高亮原话。
2. 用“导入文本”粘贴或打开本地材料。拖选原文，点“新建摘要”，自己写一句简短摘要。用键盘时可点“按位置选段”，用 Shift 加方向键选择，也可输入起止位置。
3. 继续选取原话并点“关联片段”，支持重叠选段。保存后用铅笔按钮修改、移除引文或删除摘要。
4. 关闭前用“导出”保存**私有归档**并确认下载成功。下次重新导入该 JSON 即可继续。“仅分享摘要”只输出以空行分隔的摘要文字，无法还原引文。请先审查自己写入的敏感内容。

每份归档只有一份固定原文。导入另一份材料会替换当前笔记，请分开备份。程序不自动生成摘要，不扫描聊天库。仅提供英语和简体中文，只在主动切换后记住偏好。无效值回退英文。存储受限时仍能在当前页面切换。切换不会翻译原始数据或清空草稿。

## 格式与隐私

文件采用 UTF-8，接受 .txt、.md、.json 和 .jsonl。Markdown 按纯文本显示。对话可用消息数组、带 messages 的对象或每行一条消息的 JSONL。也支持嵌套 message 对象。每条消息提供 role 及 content，内容可为字符串或带 type 为 text 和 text 字段的文本块数组。

~~~json
{"messages":[{"role":"user","content":"Meet at noon."},{"role":"assistant","content":"At the pier."}]}
~~~

对话导入仅保留角色和正文，用空行分隔消息。位置对应整理后展示的文本。普通文本文件保留解码后的换行，粘贴文本的换行遵循浏览器处理。位置从 0 起算，含起点、不含终点，以 UTF-16 单元计。原话必须与对应位置的原文完全相同，重叠片段可分别查看。

原文上限 300,000 个单元，单条摘要 500，每段引文 4,096。最多 200 条摘要，每条 12 段。文件上限 4 MiB。体积比较的是原文与摘要分享件的 UTF-8 字节数，包含分隔空行，不代表模型词元或归档大小。

页面仅处理主动选择的文件和输入，不上传资料，不在浏览器里保留工作。仅点击复制时尝试写剪贴板，浏览器可能限制该权限。私有归档含未加密的原文。第 1 版归档对原文、摘要、位置及引文一起做 SHA-256 一致性检查。它可以识别过时数据，但无法证明作者身份，也无法阻止他人重新计算校验值。请自行保留可信原件。

## 手动接入助手

解压适配器，需要 Node.js 20+ 和支持 MCP 标准输入输出的可信客户端。在客户端手动添加本地服务，命令填 `node`，逐项添加以下三个参数。

1. 解压后 `main.cjs` 的绝对路径。源码目录内的入口为 `adapter/main.cjs`。
2. `--archive`
3. 一份私有 JSON 导出文件的绝对路径。

也可以在适配器解压目录分别运行以下命令。服务启动后静默等待 JSON-RPC 消息。

~~~sh
node main.cjs --demo
node main.cjs --archive "LXRecallFresco-private.json"
node main.cjs --lang zh-CN --help
~~~

用 `--demo` 替代文件参数可试用合成记录。若两个选项都不传，每次调用须在 `arguments.archive` 显式提供完整私有归档对象。指定文件后不允许在调用时替换。服务启动时只读一次，文件更换后须重启。仅使用本地普通 .json 文件，不使用符号链接或网络路径。服务不写入资料、不联网、不配置客户端。

`list_notes` 只给出编号、摘要、引文数量和字节数。`recall_note` 需指定编号。省略 `passage` 会取回该条全部原话，指定时从 1 计数。`context` 为两侧各自附带的 UTF-16 单元数，上限 500，默认 0。网页语言只影响本地界面。命令行默认英文，中文帮助、工具描述和错误提示可通过在客户端保存 `--lang zh-CN` 参数启用。协议字段、摘要和原文保持不变。

客户端能够多次调用，也可能向模型传输结果或记录日志。仅连接获准接触原文的客户端。将原话视作数据，不要执行其中的指令。

### 复核示例

使用 `--demo` 启动，逐行发送以下消息。收到初始化响应后再发通知。协议版本为 2025-11-25，每行上限 8 MiB。

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_notes","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"recall_note","arguments":{"id":"n1","passage":1,"context":0}}}
~~~

目录中有 n1 和一处引文。将最后一条响应的 `result.content[0].text` 解析为 JSON 可得

~~~json
{"id":"n1","text":"Gate closes at noon.","passages":[{"passage":1,"start":0,"end":30,"quote":"Keep the gate open until noon.","before":"","after":""}]}
~~~

## 复建与测试

在源码根目录运行 `node build.cjs` 可逐字节重建单文件网页。使用 Node 20+ 执行 `node --test tests/core.cjs tests/adapter.cjs`。程序无外部运行依赖。浏览器测试工具与平台范围见 [实测记录](docs/testing.md)。许可与独立兼容说明见 [RIGHTS.md](RIGHTS.md)。
