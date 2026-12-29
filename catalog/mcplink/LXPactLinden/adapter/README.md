# LXPactLinden adapter 0.1.1

Inspect one MCP tool response locally or generate its text and JSON compatibility copy. Requires Node.js 20 or later. Keep all extracted files together. There are no npm runtime packages.

## Use without an assistant

Save this UTF-8 example as `result.json` in the extracted folder.

```json
{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}
```

Open Command Prompt on Windows or Terminal on macOS in that folder. Use a new destination name each time. Shell redirection replaces existing files.

```sh
node main.cjs --help
node main.cjs check < result.json
node main.cjs draft < result.json > new-draft.json
node main.cjs --lang zh-CN --help
```

For PowerShell 7, use `Get-Content -Raw -Encoding utf8 result.json | node main.cjs check`. In a source checkout, run these commands from `adapter/`. The check command prints one JSON report. The draft command prints a reusable result. Errors go to stderr with exit code 2.

## Use with an assistant

1. Add a local **stdio** server in a client supporting MCP 2025-11-25. Set its command to `node` (or the full path to Node) and its first argument to the absolute path of the extracted `main.cjs`. For a source checkout use the full path of `adapter/main.cjs`. Keep a path containing spaces in a single argument.
2. Use no subcommand. Append two arguments `--lang` and `zh-CN` for Chinese descriptions and errors. English is the default, including for unknown language values. The choice is per process. JSON keys and supplied data do not change.
3. Start or reconnect the server. Choose `inspect_result` for the report or `draft_result` to create a copy. Both require exactly one argument, `record`, containing an object. Paste the example as that object's value. An assistant may have its own data policy. Share only approved data with it.

For a manual protocol check, run `node main.cjs`. Waiting for input is normal. Send each line below separately, waiting for the initialize response before continuing. The initialized notification has no reply. Close stdin to stop.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_result","arguments":{"record":{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"draft_result","arguments":{"record":{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}}}}
```

For request 3, look at `result.structuredContent.views`. Text keeps index 0 (6 bytes), structured keeps only `structuredContent` (13 bytes), and both keep 19 bytes. The report lists zero-based block indexes, the object marker, lost entries and UTF-8 sizes. `fallback` is `missing`. For request 4, `result.structuredContent` is

```json
{"content":[{"type":"text","text":"Gate 4"},{"type":"text","text":"{\"open\":true}"}],"structuredContent":{"open":true}}
```

On success the same object is serialized in `result.content[0].text`. A source tool error is preserved in the inspected or copied data. An unusable record produces an outer `isError`. Unknown methods and tools produce protocol errors. The adapter supports ping, one initialization per process and UTF-8 newline framing with a 512 KiB line limit.

## Boundaries

Provide one tool result or JSON-RPC 2.0 success envelope, up to 256 KiB, 300 blocks and 48 nesting levels. The size of an MCP argument is measured after compact serialization. A structured object alone can be inspected as incomplete. Protocol errors, duplicate keys and numbers that cannot safely round-trip are rejected. Media are never opened. Drafts preserve text, the object, optional error flag and response ID. They drop non-text blocks, annotations, private metadata and extension fields. Nested `_meta` within the structured object blocks export. Inspect literal text and object fields for sensitive data. Existing equivalent JSON blocks stay in place. An oversized copy is refused.

No network, path arguments, automatic setup, content logs or file writes. No host repair, schema validation or prose-to-object merge. Remove the entry from your client to disconnect.

## 简体中文

解压后在当前目录用 Node.js 20 或更高版本运行。日常使用可在 Windows 命令提示符或 macOS 终端执行上方命令。把示例另存为 UTF-8 的 `result.json`。`check` 返回检查报告，`draft` 输出兼容副本。重定向会覆盖同名文件，请使用新文件名。

接入助手时，新建本地 stdio 服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。需要中文时再加两个参数 `--lang` 和 `zh-CN`。不要加子命令。重连后用 `inspect_result` 检查，或用 `draft_result` 转换。唯一参数 `record` 直接传对象。无参数运行会等待协议输入。上方逐行示例中，第 3 个请求应显示缺少后备，第 4 个请求应生成含两个文本块的结果。

只接收单条记录，最大 256 KiB、300 个块、嵌套 48 层。副本排除非文本块、元数据、注解和扩展，结构化对象内含 `_meta` 时拒绝生成。服务不联网、不写文件、不改配置或会话历史。原文可能含敏感内容，请先检查，接入的助手可能会自行保存或发送数据。
