# LXPromptAcanthus adapter 0.1.0

Inspect and fill system prompt templates over local MCP stdio. Requires Node.js 22 or later. There is no package installation, port, API key or model dependency.

## Connect

1. Extract the entire Adapter ZIP to a permanent folder. Keep `main.cjs` and `core.cjs` together.
2. In a terminal run `node --version` and then `node -p "process.execPath"`. Use the resulting executable path for **Command** if your MCP client cannot find `node`.
3. In a client supporting local stdio servers, add a server named `lxpromptacanthus`. Use `node` as the command and the absolute path of the extracted `main.cjs` as its **one** argument. In a JSON settings editor use forward slashes on Windows and replace the example path below. Merge into your current configuration without replacing other servers.

```json
{
  "mcpServers": {
    "lxpromptacanthus": {
      "command": "node",
      "args": ["<absolute path to extracted main.cjs>"]
    }
  }
}
```

4. Reconnect, list tools, then call `lxpromptacanthus_render` with the following arguments. The first result reads “Summarize tides in 3 lines.” The second uses 5.

```json
{
  "template": "Summarize {{topic}} in {{n}} lines.",
  "fields": {"n": {"type": "number", "default": "3"}},
  "rows": [{"topic": "tides"}, {"topic": "waves", "n": 5}]
}
```

For a direct test, run `node main.cjs` in the extracted folder and send these four lines, one at a time. It waits for input silently. The notification has no reply. Close the input stream or press Ctrl+C to stop.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxpromptacanthus_render","arguments":{"template":"Read {{book}}.","rows":[{"book":"Tidal Notes"}]}}}
```

## Contract

Use UTF-8 JSON-RPC 2.0, one message per line. The supported protocol is 2025-11-25.

- `lxpromptacanthus_inspect` takes a string `template`, optional `fields` object and optional `language` (`en` by default, or `zh-CN`). Returns `names`, `tokens` with zero-based UTF-16 offsets and exclusive ends, and `errors`.
- `lxpromptacanthus_render` adds exactly one of `rows` (array of objects containing strings or finite numbers) or `table` (CSV or TSV text with a header). Returns `errors`, `valid` and ordered `results`. Each has a one-based `row`, `errors` and, on success, `text`. Read JSON from `result.content[0].text`. Check `isError` before using the result. Invalid rows can appear next to valid ones. Structural errors stop the batch. Line and column numbers start at 1.
- Use a saved template JSON directly for inspection. Add `rows` or `table` to render. Names are case sensitive and may contain letters, numbers and underscores, beginning with a letter or underscore. Up to 64 characters. Reserved names are `__proto__`, `prototype` and `constructor`.
- Field keys match placeholders. A rule accepts `type` (text by default, number, date or choice), `required` (true by default), `default` (string) and, for choice only, `options` (1–64 unique strings of up to 256 units each). Supply exact choices, finite decimals or valid YYYY-MM-DD dates. Pass identifiers as strings to preserve leading zeros. Missing or blank input uses a nonblank default first, then fails if required or becomes empty if optional.
- Templates use literal double braces around field names. No evaluation, nested substitution, clock lookup, file access through arguments, or inference. Pass dates explicitly. Treat all output as untrusted text and review it before use.
- Limits in UTF-16 units are 32,000 per template, 8,192 per value, 1,000,000 for table or total row inputs and 1,000,000 for rendered text across all rows. Up to 64 fields, 512 occurrences and 500 rows. Each physical request line is limited to 2 MiB. Reduce large batches if the client has smaller limits.
- Bad JSON or oversized lines return -32700. Invalid envelopes, unknown methods and invalid parameters use -32600, -32601 and -32602. Tool diagnostics support both languages. No disk logs or outbound requests. Your client may retain or transmit tool data according to its own settings.

## 简体中文

需要 Node.js 22 或更高版本。完整解压 ZIP，在支持本地 stdio 的 MCP 客户端中新增服务。命令填 `node`，唯一参数填解压后 `main.cjs` 的绝对路径。保持同目录的 `core.cjs` 不动。客户端找不到 Node 时，运行 `node -p "process.execPath"`，把输出路径填入命令栏。

连接后先列出工具。用 `lxpromptacanthus_inspect` 检查模板和规则，用 `lxpromptacanthus_render` 生成正文。可将以下 JSON 作为后者的参数。

```json
{"template":"按{{格式}}介绍{{主题}}。","fields":{"格式":{"type":"choice","options":["要点","短文"],"default":"要点"}},"language":"zh-CN","table":"主题,格式\n潮汐,\n波浪,短文"}
```

返回的 `result.content[0].text` 为 JSON 文本。先检查 `isError`，再逐行查看 `results`。缺少必填值会指出行号和字段。服务不会写入日志或调用模型，客户端可能另行记录或发送内容。
