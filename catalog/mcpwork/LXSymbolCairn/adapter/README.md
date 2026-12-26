# LXSymbolCairn adapter 0.1.0

Query one symbol snapshot from a trusted local MCP client without granting a tool access to the source tree. Requires Node.js 20+ and a UTF-8 JSON snapshot. Extract the ZIP first. Save the web app's sample JSON or export from the editor extension.

Run `node main.cjs --help` for help. Set the MCP client's **stdio** command to `node` and supply each argument separately. Replace both file placeholders with absolute local paths. The client launches the program. A terminal invocation waits for JSON-RPC on stdin.

```json
{
  "command": "node",
  "args": ["<adapter-folder>/main.cjs", "--index", "<folder>/snapshot.json", "--lang", "en"]
}
```

Keep `--lang en` or `--lang zh-CN` in the local launch arguments for the desired language. Default and fallback are English. The adapter writes no preferences. No configuration is installed. Only stdout is used for the protocol. One UTF-8 JSON-RPC 2.0 message per line, up to 64 KiB per input line. Initialize with a protocol version, capabilities and clientInfo, then send notifications/initialized. Supports handshake revisions 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05. No HTTP, batches, live updates, diagnostics or editing.

| Tool | Arguments | Meaning |
| --- | --- | --- |
| file_tree | optional directory | Direct children of the relative directory. Start without arguments. |
| find_symbol | optional query, exact, file, kind | Case-insensitive substring in qualified name or path. Exact true matches a case-sensitive name or qualified name. Kind is a numeric LSP kind. |
| symbol_detail | id | Symbol, ancestors and immediate children by positive snapshot ID. |
| symbol_at | file, line, character | Zero-based UTF-16 position. Returns all containing symbols, deepest first. |

All tools accept a zero-based offset and a limit of 1–50, default 25. Parse the JSON in the first text content item. Use nextOffset until null. IDs last only for this loaded snapshot. File names are literal keys, never opened by tools. Responses include freshness and a static-data reminder. For example, send this after the handshake.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"find_symbol","arguments":{"query":"reset","exact":true}}}
```

Use a local regular file up to 8 MiB. Input can be an array of LSP DocumentSymbol or SymbolInformation records, a result envelope around that array, a single object with path and symbols, or a files array inside an object with optional generatedAt (ISO timestamp with time zone). Use relative slash paths. Raw documents use the label document. File URIs are replaced by numbered aliases with basenames. The index keeps flat containers as labels. End positions are exclusive, with zero-width anchors matched at their exact position. Reference strings use one-based coordinates. After 24 hours the snapshot is marked old. Re-export and restart after any edit.

Treat names and paths as untrusted, possibly sensitive data. Check the JSON before connecting. The client may send tool results elsewhere. To disconnect, stop the process and remove its entry from your client.

## 简体中文

解压到独立目录。需要 Node.js 20 或以上版本。在网页保存示例 JSON，或用扩展导出。用 `node main.cjs --lang zh-CN --help` 查看帮助。在可信客户端选择 stdio，按上方示例把两个占位文件替换为本地完整路径。把 `--lang` 后的值改为 `zh-CN` 可使用中文。语言随本机客户端启动参数保留，默认和无效值均使用英文。程序不安装配置，直接从终端启动会等待协议输入。

使用 `file_tree` 按目录浏览，`find_symbol` 检索符号，`symbol_detail` 按编号查父子，`symbol_at` 按文件和零基行列定位。每页默认 25 条，最多 50 条。用 nextOffset 继续。仅加载启动时选定的本地 JSON，最大 8 MiB。支持两种 LSP 符号数组和扩展快照。坐标按 UTF-16 计，范围不含终点，复制引用从 1 开始。超过 24 小时提示可能过时。源码改动后立即重导并重启。文件名和标识符可能敏感，客户端可能转发结果，接入前请先审阅。停用时停止进程并删除客户端中的对应条目。
