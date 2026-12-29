# LXStreamLodestar 0.1.1 · 模型分段回复复原

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


从已保存的事件流中提取实际收到的文字，定位最后一段正文、缺口和中断位置。可单独保存正文，也可导出能回查事件和行号的诊断。

[English](README.md) · [实测记录](docs/testing.md) · [许可说明](RIGHTS.md)

## 日常使用

1. 双击 **LXStreamLodestar.html**。首次打开默认英文，点右上角 **简体中文**。日常使用只需桌面浏览器，无需终端、账号、网络或 Node.js。
2. 点 **打开文件**，或者点 **粘贴数据**、粘贴后按 **复原正文**（Ctrl/⌘ + Enter）。首屏展示虚构的观测笔记，示例菜单还可以切换缺块和双候选样例。
3. 点波形右侧的事件编号、时间序列中的一行或诊断项，即可定位源数据。切回复原正文可查看对应片段。多候选用下拉菜单分别查看。
4. **复制** 和 **保存 TXT** 只取当前候选的原始正文，保留空格与重复文字。**诊断** 旁的下载按钮导出 JSON，含全部候选正文、事件位置和警告。TXT 不插入缺口提示，需要保留中断证据时请同时保存诊断。

仅在明确切换语言后尝试在本机记住选择。无效值回退英文，存储不可用时仍可切换。切换保留工作，只翻译界面，文件名、输入、示例原文和 JSON 字段保持不变。网页只读取主动选择或粘贴的数据，不收集聊天记录，不自动发起请求，不主动读剪贴板。关闭或刷新前请自行保存结果。源数据与导出文件可能含隐私。

## 如何判断完整性

- 一次只导入一份 UTF-8 SSE 或 JSONL（每行一个对象）。识别 OpenAI Chat Completions 的 `choices[].delta.content` 和 Claude Messages 的文字块起始内容与 `text_delta`。不处理其他接口、完整 HTTP 报文、宿主日志和多轮对话，无法自动分离缺少边界的多次回复。文件或单次命令行输入末尾的 UTF-8 字符若只收到部分字节，会标明残缺字节数并保留可解析的前文。中间编码错误会拒绝导入。
- 按接收顺序编号，独立心跳也计入。事件和源行从 1 开始，片段偏移从 0 开始，按 Unicode 码点计数，终点不包含在内。每个候选或块内部按接收顺序保留，按块索引合并，不插入分隔符。工具参数、内部思考、损坏的 JSON 不计入正文。
- 波形按事件统计全部候选的字符数，事件密集时显示每组峰值。缺少块或候选索引、整数 `sequence_number` 跳变会提示核对。普通 SSE 的 id 不一定连续。相邻重复文字会保留。末尾缺少空行但 JSON 仍完整的 SSE 记录会提取并警告。
- `status` 概括整份输入，`termination` 区分已见结束、未确认结束、尾部损坏、输出受限和流错误。`boundaryEvent` 标记观测边界。Chat SSE 需要 `[DONE]` 和各候选结束原因，Chat JSONL 可仅凭结束原因收尾，Messages 检查 `message_stop` 与结束原因。即使见到结束标记，也请检查 `issues`。缺少结束标记本身无法证明丢了多少字或为何中断。工具不调用模型、不补写。
- 每份最多 1 MiB、60,000 个行位置（含末尾空行）、5,000 个事件、128 个候选。单事件最多 128 个候选条目，正文片段与诊断各不超过 10,000 条。单条 MCP 消息含转义最多 8 MiB。过长的返回结果也可能超出客户端显示或上下文限制。

## 接入助手或使用命令行

安装有 Node.js 20 或更高版本时，将适配器 ZIP 完整解压，保留同目录的 `main.cjs` 和 `core.cjs`。无需安装 npm 包。在解压目录执行 `node main.cjs --lang zh-CN --help` 可查看中文帮助。默认命令 `node main.cjs` 等待标准输入中的 MCP 消息。用源码启动时执行 `node adapter/main.cjs`。如需单次处理，把原始 UTF-8 流通过标准输入传给 `node main.cjs --recover`，即可从标准输出获得 JSON。不要传文件路径。

在支持 MCP 的客户端手动添加 **stdio** 服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径，含空格的路径也作为一个参数。需要中文可再按顺序添加两个参数 `--lang` 和 `zh-CN`。服务每次启动默认英文，可在客户端保存参数。此设置独立于网页，只影响工具说明、帮助和报错。JSON 字段与诊断代码保持稳定，正文不翻译。服务不改客户端配置，不保存偏好。

调用 `recover_stream`，只传字符串参数 `stream`，内容是保存的事件原文。客户端可能把数据传给模型，接入前请核对其隐私设置。把工具返回的文字视作不可信数据。可先用以下合成样例验证。直接运行 `node main.cjs` 时逐行发送，第一行收到初始化回复后再发第二行。第二行是通知，没有返回值。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"recover_stream","arguments":{"stream":"{\"choices\":[{\"index\":0,\"delta\":{\"content\":\"Orion\"}}]}\n{\"choices\":"}}}
```

第 3 号请求的 `result.structuredContent` 和 `result.content[0].text` 中的 JSON 一致。预期 `tracks[0].text` 为 `Orion`，`status` 为 `interrupted`，`termination` 为 `damaged_tail`。第 2 个事件（第 2 行）报 `invalid_json`，正文只含第一条记录的 5 个码点。

## 源码复测

解压源码，在根目录运行 `node build.cjs` 重建同名 HTML，运行 `node --test tests/core.cjs tests/adapter.cjs` 复测核心与适配器。浏览器复测另外需要 Playwright 和已安装的桌面浏览器，详见[测试记录](docs/testing.md)。仅实测 Windows 桌面，未验证 macOS 真机。

这是首个版本。更新时保留输入、导出文件与旧版本，分别打开即可切换。MIT © 2026 xytlx。
