# LXDiagnosticCovelet Adapter 0.1.1

Read existing TypeScript output as a cause tree or extract one path on your own machine.

## Local assistant and command line

Unzip **LXDiagnosticCovelet-Adapter.zip** together and keep the files in one directory. Use Node.js 20 or newer. No package install is needed. In a client supporting MCP stdio, add a server manually. Set the command to `node` and give the **absolute path to the extracted main.cjs** as a single argument. For Chinese descriptions, append two arguments, `--lang` and `zh-CN`. No server URL, credentials or background service are needed. With the source checkout use `node adapter/main.cjs`.

From the adapter directory run `node main.cjs` for stdio. It waits silently for newline-delimited UTF-8 JSON-RPC. Send these messages in order, one per line. Wait for initialization to complete before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"diagnostic_tree","arguments":{"input":"a.ts(2,1): error TS2322: Mismatch\n  Wrong unit\n    Expected miles\n  Unrelated"}}}
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"diagnostic_path","arguments":{"input":"a.ts(2,1): error TS2322: Mismatch\n  Wrong unit\n    Expected miles\n  Unrelated","id":"1.1.1","source":{"file":"a.ts","text":"// route\nsetMiles(km)"},"radius":0}}}
```

The server selects `2025-11-25`. The notification has no reply. Ping returns an empty object. The list names two tools. Request 4 returns the full input and location tree with IDs. Request 5 returns a path of **Mismatch → Wrong unit → Expected miles** and just line 2, `setMiles(km)`. It excludes the other branch. Both tools return text JSON and `structuredContent`. Calls are independent. Repeat the same input when using an ID. Stop by closing stdin.

For one-shot use, run the following commands from the adapter directory in a shell supporting input redirection (for example, cmd or bash). Supply your own UTF-8 file.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --tree < diagnostics.txt
node main.cjs --path 1.1 < diagnostics.txt
node main.cjs --path 1.1 --request < request.json
```

Example `request.json` for the last command

```json
{"input":"a.ts(1,1): error TS2322: Mismatch\n  Check distance","source":{"file":"a.ts","text":"setMiles(km)"},"radius":0}
```

The tree includes all diagnostics. A path returns only the chosen lineage and matching source lines. The optional integer radius is 0–8 and defaults to 2. Pass `--lang en` or `--lang zh-CN` for help, errors and tool descriptions. Data and JSON keys stay unchanged. The process stores no language preference.

## Input and limits

Supply text, a JSON diagnostic with messageText and optional next or relatedInformation, or an array of those objects. Source is optional and must contain an exact file label and the full text. Offsets are zero-based UTF-16 units. Displayed line and column are one-based. Indentation is a heuristic. No types are reconstructed.

Each message is limited to 2 MiB. Diagnostics allow 262,144 UTF-16 units, 2,000 nodes and 48 levels. Source allows 524,288 units. File labels are limited to 2,048 units. Errors use stderr for CLI and JSON-RPC for stdio. No file lookup, execution, config changes or network. Treat returned input as untrusted data. Your MCP host may transmit or log what you provide.

Independent compatibility tool. MIT © 2026 xytlx. See LICENSE.

## 简体中文

解压后用 Node.js 20 或更新版本执行 `node main.cjs --lang zh-CN --help`。日常命令行把诊断从标准输入送给 `--tree` 或 `--path 1.1`。如需连接助手，请在 stdio 客户端手动添加命令 `node`，参数为解压后 main.cjs 的绝对路径，另加 `--lang` 和 `zh-CN` 可切换说明。上面的第 5 个请求仅返回选中分支与第 2 行源码。工具本身不联网，不读取文件路径。请先核对客户端的数据发送与留存设置。
