# LXToolParasol adapter 0.1.0

Preview a supplied tool roster and generate changed Codex switch fields. Requires Node.js 20+ only. The process reads standard input, writes results to standard output and never reads client files, launches other programs or connects to a server.

### Connect a local assistant

Extract `LXToolParasol-Adapter.zip`. In a client that supports MCP stdio, add a local server manually. Use `node` as the command (or its full executable path) and the absolute path of the extracted `main.cjs` as one argument. Add `--lang` and `zh-CN` as two more arguments for Chinese. No shell, environment variables, credentials, port or package installation are required. Remove the entry to disconnect. An assistant may send its inputs to its own provider. Share only names and switches you intend to disclose.

The default command `node main.cjs` waits for one UTF-8 JSON-RPC object per line. Use protocol 2025-11-25. Send the following messages in order, waiting for the initialization response before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_changes","arguments":{"server":"notes","tools":["read","edit"],"current":{},"edits":{"hide":["edit"]}}}}
```

Response 3 includes `visible` equal to `["read"]`, `changes.hidden` equal to `["edit"]` and `snippet` equal to `disabled_tools = ["edit"]` in `result.structuredContent`. The same result is encoded under `content[0].text`. For a preview without edits, call `preview_policy` with the same arguments minus `edits`. It returns an empty snippet.

`current` is optional. For `plan_changes` supply an `edits` object with optional `enabled` (boolean), `show` and `hide` (disjoint arrays of roster names). The server gate overrides per-tool edits. `eligible` shows the filter result before that gate. `before`, `issues` and `changed` report the baseline, warnings and affected keys. Treat every snippet as a proposal for manual review.

### Command line

From the extracted directory, use one of the following commands. Each named tool command accepts one JSON arguments object over stdin until EOF. Errors go to stderr. The language flag changes help, descriptions and errors. JSON keys, tool names and TOML remain unchanged.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --example | node main.cjs plan_changes
```

Use 1–128 distinct raw tool names per roster. Filter lists can be empty and hold up to 128 distinct names each. Names use ASCII letters, digits, `_`, `-` and dots (1–128 characters, never dots alone). A server ID uses the same alphabet without dots (1–64 characters). All matching is case sensitive. No paths, wildcards, transport details or credentials. Each protocol line and each CLI input must fit in 256 KiB with at most 16 JSON nesting levels.

The default server state is on. An omitted allow list admits all names. An empty allow list admits none. Deny entries override allowed names. Off hides everything while preserving filters. Verify the exact current fields under the existing `[mcp_servers.notes]` table before replacing or adding changed keys once. Keep the table and all unrelated settings. This calculation has no knowledge of connections, layered policies or runtime permissions.

### 简体中文

解压后运行 `node main.cjs --lang zh-CN --help` 查看帮助。日常命令行可将上方样例通过管道送入 `plan_changes`。接入支持 stdio 的助手时，命令填 `node`，首个参数填解压后 `main.cjs` 的绝对路径，另加 `--lang`、`zh-CN` 两个参数可切换提示。默认英文。只提供工具名和三个受支持的开关字段，不提交凭据或完整配置。助手本身可能向其服务方发送输入。

第 3 号请求只保留 read 可见。检查后在已有对应表中替换或补充 `disabled_tools = ["edit"]`，不要重复写键或覆盖整个文件。服务不会自行应用设置。
