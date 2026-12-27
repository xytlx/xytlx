# LXDraftBranchlet adapter 0.1.0

Local MCP stdio and JSON command line for Node.js 20+. No packages required.
Extract the entire adapter ZIP. Run `node main.cjs --help` in that folder. For your MCP client, manually set transport to stdio, command to `node` and the first argument to the absolute path of the extracted `main.cjs`. Supply each argument separately. Keep `core.cjs` beside it. Add `--lang` and `zh-CN` for Chinese descriptions. Default is English.

Run `node main.cjs` for MCP 2025-11-25. A silent terminal is expected. Write one UTF-8 JSON-RPC object per line. End input to stop. No logs on stdout. The server offers its supported version when a client requests another one. Stop if your client cannot use that version.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"example","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_branch","arguments":{"graph":{"messages":[{"id":"a","role":"user","content":"Tea?"},{"id":"b","role":"assistant","content":"Which kind?"},{"id":"c","role":"user","content":"Black."}]},"nodeId":"c","mode":"rewrite","content":"Green."}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"extract_path","arguments":{"graph":{"nodes":[{"id":"a","parent":null,"role":"user","content":"Tea?"},{"id":"b","parent":"a","role":"assistant","content":"Which kind?"},{"id":"c","parent":"b","role":"user","content":"Black."},{"id":"m4","parent":"b","role":"user","content":"Green.","draft":true}]},"nodeId":"m4"}}}
```

Four replies are expected. Request 3 returns the whole tree, with the new draft `m4` under `b`. Request 4 returns messages `a, b, m4`. In practice pass the previous result's `structuredContent` back as `graph`. Each call stands alone.

For shell use run `node main.cjs --call extract_path` and enter the following line, followed by EOF. The returned messages contain only `a`.

```json
{"graph":{"messages":[{"id":"a","role":"user","content":"Tea?"}]},"nodeId":"a"}
```

- `create_branch` takes graph, nodeId, content and mode. Use `rewrite` to create a sibling with the same role or `continue` to add a child. Only continue accepts an optional role (`user` by default, or `assistant`). New messages always have `draft:true`.
- `extract_path` takes graph and nodeId. It returns the title and ordered ancestor messages including the target. A graph is a single object with nodes, linear messages or a text mapping. Use string IDs with ASCII letters, digits, underscore, tilde, colon, dot or hyphen, 1–128 characters, no leading dot. Use null for the initial parent. The identifier in a mapping is its key.
- Limits are 4 MiB per line, 64 nested containers, 1 MiB per normalized tree, 1,000 messages, 32,000 UTF-16 units of text per message and 240 for the title. Send text only. No media, file paths as inputs, external commands, model requests, client configuration changes or persisted conversations. A client can log or send its own inputs and results. Review client settings before using personal data.

## 简体中文

解压整个适配器包，保留同目录的 `core.cjs`。安装了 Node.js 20 或更高版本即可运行，无需额外依赖。用 `node main.cjs --lang zh-CN --help` 查看中文帮助。手动配置 MCP 客户端时选 stdio，命令填 `node`，参数依次填解压后 `main.cjs` 的绝对路径、`--lang`、`zh-CN`。默认英文，语言只影响说明和错误提示。

直接运行 `node main.cjs` 后等待协议输入。上方五行请求应收到四条响应。第三个请求编号对应建分支，保留旧节点 c，在 b 下新建草稿 m4。编号 4 只返回 a、b、m4。每次都要传完整 graph，可把上次返回的 structuredContent 用作新图。rewrite 同级改写，continue 向后接续，只有接续可选 user 或 assistant 角色。单独运行 `node main.cjs --call extract_path` 后输入上面的单行参数即可提取路径。

仅处理自己明确提供的单段文本对话。每行最多 4 MiB，嵌套至多 64 层，整理后的树最多 1 MiB、1,000 条消息。每条消息最多 32,000 个 UTF-16 单元，标题最多 240 个。服务不联网、不写入文件、不读取指定路径、不执行命令、不生成回复。客户端可能另行记录或发送内容，接入前请检查其设置。
