# LXVersionBorage stdio adapter · 0.1.0

Use this independent read-only MCP service to plan static tool lists for a target server release and compare registrations across releases. The service has no third-party runtime dependencies. It never loads user modules, starts the registered tools, follows schema references, edits files, logs inputs or connects to a server.

## Connect

1. Check `node --version` for Node.js 22 or newer. Extract the entire adapter ZIP into a folder. Keep `core.cjs` beside `main.cjs`.
2. In a client that accepts MCP 2025-11-25 over stdio, set the command to `node`. Add the absolute path to the extracted `main.cjs` as a single argument, even if the path contains spaces. To use Simplified Chinese, append two distinct arguments `--lang` and `zh-CN`. Default and invalid launch preferences use English. No port, secret, shell command or environment variable is required.
3. Start the connection. The client should list **lxvb_resolve** and **lxvb_compare**. Call one with your registrations. The client controls any onward sharing of these definitions.

For a manual smoke test, open a terminal in the extracted folder and run `node main.cjs`. It waits quietly for newline-delimited UTF-8 messages. Send each line below in order. The initialized notification has no reply. End input to exit.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"test-client","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxvb_resolve","arguments":{"target":"2.1.0","entries":[{"name":"read","version":"1.0.0","range":"^2.0.0"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"lxvb_compare","arguments":{"baseline":"1.0.0","target":"2.1.0","language":"zh-CN","entries":[{"name":"read","version":"1.0.0","range":"^2.0.0"}]}}}
```

Reply 3 contains one definition under `result.structuredContent.manifest.tools`. Reply 4 reports an added selection. The adapter's own `tools/list` always describes just the two analysis operations. The generated manifest is static data for a separate server.

## Contract

Both operations accept an array named `entries`, a server release `target`, and optional `language` (`en` or `zh-CN`). Comparison additionally requires `baseline`. Every entry needs an ASCII tool name (`name`, 1–128 letters, digits, dots, underscores or hyphens), tool `version` and server `range`. Optional fields are `priority` (integer −9999 to 9999, default 0), `deprecated` (default false), `description`, `title`, `inputSchema` and `outputSchema`. Schemas must describe objects. Only the root type, properties container and required array are checked. A missing input schema defaults to an object with no properties declared. Text fields are limited to 4096 UTF-16 units.

Use full SemVer 2.0.0 versions up to 128 characters. Build labels have no precedence. Prereleases participate in all comparisons. Ranges support `*`, an exact version, up to eight space-separated comparisons with attached `=`, `<`, `>`, `<=` or `>=`, or a single `~` or `^` with a full version. The latter two include the given version and exclude the next minor or the next increment of the first nonzero component, respectively. For `^0.0.0` the bound is 0.0.1. A prerelease below a stable upper bound may match. No partial versions, OR, x or hyphen ranges.

Exclude deprecated and nonmatching entries. Group by exact name, prefer the highest priority, then highest tool version. Any tie at the top blocks the affected manifest. Fix the listed one-based rows or restrict their ranges. Resolution returns `ok`, `target`, `manifest`, `decisions` and `conflicts`. Comparison returns `before`, `after`, `ok` and `changes` by selected registration row. Changes are null on conflict. Codes are stable across languages. Structured reports also appear as serialized JSON in text content.

Payload limits are 512 KiB per line and 24 levels of nesting including the request envelope. Up to 500 rows, 256 KiB for the compact array, 512 characters per range. Use strings for precision-sensitive numbers. Duplicate keys are rejected. Unknown methods, unknown tools and invalid envelopes yield JSON-RPC errors. Invalid arguments and conflicts set `isError`. Correct and retry in the same session.

## 简体中文

完整解压后，在 MCP 客户端中将命令设为 `node`，依次传入 `main.cjs` 的绝对路径、`--lang`、`zh-CN`。要求 Node.js 22 及以上。服务等待标准输入时不打印提示。可逐行发送上面的示例，第三个响应返回静态定义，第四个响应显示新增工具。请求中可用 `language` 覆盖本次语言。服务不连接外网，不加载或执行登记的工具。

`entries` 每行必填工具名 `name`、工具版本 `version`、适用服务范围 `range`。以 `target` 解析，比较另填 `baseline`。先去除弃用和范围外的登记，再比优先级和完整语义版本。预发布版参与比较，构建标签不影响先后。最高位并列时该端清单为空值，请按行号改优先级或范围再试。最多 500 行、紧凑数组 256 KiB、单行请求 512 KiB。

MIT © 2026 xytlx. Independent compatibility implementation. No affiliation or endorsement.
