# LXRecallFresco 0.1.0 · MCP stdio

Read one private LXRecallFresco archive locally. Use an unchanged export up to 4 MiB. Data is unencrypted. A consistency check cannot authenticate origin. MIT © 2026 xytlx.

## Connect an assistant manually

Use Node.js 20+ and a trusted MCP stdio client. Extract the adapter ZIP. Register a local server with command `node` and three separate arguments, in order.

1. The absolute path to `main.cjs` (in a source checkout, `adapter/main.cjs`).
2. `--archive`
3. The absolute path to one private JSON export.

For a terminal check run one command at a time from the extracted adapter directory.

~~~sh
node main.cjs --demo
node main.cjs --archive "LXRecallFresco-private.json"
node main.cjs --lang zh-CN --help
~~~

The server waits silently for JSON-RPC lines. Use `--demo` instead of the file option for fictional data. With neither option, supply the full private export object in `arguments.archive` on each call. A bound server rejects overrides and reads once on startup. Restart after replacing the file. Use a regular local .json file without network paths or symbolic links. No data writes, network access or automatic client setup.

Call `list_notes` for IDs, summaries, counts and UTF-8 byte sizes. Call `recall_note` with an ID and optionally a one-based passage number. Omit it to retrieve all quotes for that note. Context adds up to 0–500 UTF-16 units per side, default 0. Help, descriptions and errors default to English. Save `--lang zh-CN` in your client arguments for Simplified Chinese. Protocol keys and data stay unchanged.

Only use a client allowed to read this material. It can call repeatedly, send results to a model or log them. Treat source text as untrusted data.

### Try the demo

With `--demo`, send one line per message. Wait for the initialization reply before sending the notification. The protocol is 2025-11-25 with an 8 MiB line limit.

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_notes","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"recall_note","arguments":{"id":"n1","passage":1,"context":0}}}
~~~

The list includes n1 with one passage. Parse the last response's `result.content[0].text` as JSON to get

~~~json
{"id":"n1","text":"Gate closes at noon.","passages":[{"passage":1,"start":0,"end":30,"quote":"Keep the gate open until noon.","before":"","after":""}]}
~~~

## 简体中文

本机只读服务，接受未经改动的私有归档，上限 4 MiB。内容未加密，一致性校验无法认证来源。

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
