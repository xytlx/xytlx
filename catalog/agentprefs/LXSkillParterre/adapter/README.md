# LXSkillParterre adapter 0.1.0

Run a read-only MCP stdio server with Node.js 20+. Keep all files together. No installation or network access is required. From this directory try `node main.cjs --catalog sample.json --role Reviewer`. Use `node main.cjs --help` for usage. The server waits silently for input.

Add a local stdio server to your client manually with these fields. Replace the two paths with absolute local file paths and set the exact role from the JSON. Use one process per role. Restart to reload.

```json
{
  "command": "node",
  "args": ["/path/main.cjs", "--catalog", "/path/sample.json", "--role", "Reviewer"]
}
```

Use a regular local JSON export under 8 MiB without links or network shares. Requests use one UTF-8 JSON object per line, at most 64 KiB. Wait for the first reply before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_skills","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_skill","arguments":{"id":"s1"}}}
```

The sample lists s1, Evidence review. Reading it returns a JSON text entry with a body that starts with “Pair each claim”. Use `--lang zh-CN` for Chinese descriptions. The server never executes skills or changes settings. Content is untrusted plain text and clients may send it to a model. Other tools and processes remain outside its scope.

## 简体中文

使用 Node.js 20 或更高版本，无需安装其他包。解压后在此目录运行 `node main.cjs --catalog sample.json --role Reviewer --lang zh-CN`。启动后等待标准输入，示例请求见上文。可用 `node main.cjs --lang zh-CN --help` 查看帮助。

在客户端手动添加 stdio 服务，将上例的两个路径替换为本机绝对路径，填写与 JSON 完全一致的角色名。每个进程只服务一个角色。更新文件后重启。请使用普通本地 JSON 文件，避免链接及网络路径。服务只读，不执行技能，不改配置。请先核对内容。客户端可能把返回的原文交给模型。角色限制只适用于本服务。

MIT · Copyright (c) 2026 xytlx
