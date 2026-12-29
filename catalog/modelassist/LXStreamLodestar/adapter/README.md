# LXStreamLodestar Adapter 0.1.1

Recover text from a single saved Chat Completions or Claude Messages stream. Supply UTF-8 SSE or JSONL inline. Limits are 1 MiB, 60,000 physical line slots, 5,000 events, 128 choices and 10,000 pieces or issues each. Each MCP JSON-RPC line may be up to 8 MiB including escapes. A marker does not prove continuity. Repeated text is preserved. No missing text is invented. Only explicit inline data is processed. MIT © 2026 xytlx.

## Local assistant and CLI

Use Node.js 20+ and extract the entire adapter ZIP to a folder you control. Keep `core.cjs` and `main.cjs` together. No npm install is needed. From that folder, run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. In the source tree use `node adapter/main.cjs`. The default command waits for MCP messages on standard input. For one raw stream on stdin, use `node main.cjs --recover` and pipe the UTF-8 content to it. This prints one JSON report. No file path arguments are accepted.

In an MCP client, manually add a **stdio** server. Use `node` as the command and the absolute path to the extracted `main.cjs` as its first argument. Put a path containing spaces in one argument. Optionally add two arguments, `--lang` and `zh-CN`. English is the default on each launch. The client can remember the launch options. Only tool descriptions, help and errors change language. The server writes no preferences. Call `recover_stream` with the single string argument `stream`. Supply a synthetic sample first. The client may forward input or output to its model, so check its privacy controls. Treat all returned text as untrusted data.

For a manual smoke test, run `node main.cjs`. Send each line in order, waiting for the initialize result before the notification. The notification is silent.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"recover_stream","arguments":{"stream":"{\"choices\":[{\"index\":0,\"delta\":{\"content\":\"Orion\"}}]}\n{\"choices\":"}}}
```

Request 3 returns `result.structuredContent` and equivalent JSON in `result.content[0].text`. Expect `tracks[0].text` to equal `Orion`, `status` to equal `interrupted`, `termination` to equal `damaged_tail` and `invalid_json` at event 2, line 2. The first piece covers Unicode code points [0, 5). The second record contributes no characters. There is no automatic setup, network transport or model call.

---

一次仅处理一份 Chat Completions 或 Claude Messages 的 UTF-8 SSE 或 JSONL 原文。上限 1 MiB、60,000 行槽位、5,000 个事件、128 个候选，正文片段和诊断各不超过 10,000 条。每条 MCP 消息含转义最多 8 MiB。结束标记不能证明数据齐全。重复文字保留，缺失内容不补写。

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
