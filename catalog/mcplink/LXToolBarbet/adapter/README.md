# LXToolBarbet 0.1.0

Preview and selectively apply missing parameter descriptions from Python docstrings. MIT © 2026 xytlx.

## Local CLI and assistant setup

Install Node.js 20 or newer if needed. Extract **LXToolBarbet-Adapter.zip** to a folder you control and keep its files together. Open a terminal there. With the source archive, first enter `adapter`. No npm packages are needed.

- Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. English is the default and fallback. Use `--lang zh-CN` on each launch or save it in the client configuration. This changes human messages only. JSON keys, reason codes and submitted content stay unchanged.
- For a one-off run, save the following object as UTF-8 `request.json`. From PowerShell, run `Get-Content -Raw -Encoding utf8 request.json | node main.cjs --cli` with UTF-8 pipeline encoding. From a POSIX shell, use `node main.cjs --cli < request.json`. Read the JSON from stdout. Invalid input sets exit code 1 and writes a diagnostic to stderr.

```json
{"docstring":"Args:\n    topic: Search subject.\n    limit: Result count.","tool":{"name":"find","inputSchema":{"type":"object","properties":{"topic":{"type":"string"},"limit":{"type":"integer","description":"Maximum hits."}},"required":["topic"]}},"accept":[{"target":"topic","line":2}]}
```

For an assistant that supports local MCP stdio, add a server in its settings. Choose `node` as the command, and the **absolute path to the extracted main.cjs** as the first argument. The equivalent command from the source root is `node adapter/main.cjs`. No port, token or Python is needed. For clients using an `mcpServers` object, replace the illustrative path below and merge this entry into your existing settings.

```json
{
  "mcpServers": {
    "barbet": {
      "command": "node",
      "args": ["C:/Tools/LXToolBarbet/main.cjs", "--lang", "en"]
    }
  }
}
```

Reconnect and look for **align_descriptions**. Ask for a preview using `docstring` and `tool` only. Check `entries` and `suggestions`, then resend the same input with an explicit `accept` list. Each pair identifies one target and the source entry's starting line, counting from 1 including blank lines. Each target and each source line can be used once. Confirm pairs before sending. A client can supply these pairs itself.

### Reproducible stdio exchange

Running `node main.cjs` alone waits for JSON-RPC. Send one JSON message per line, waiting for initialization before the notification. The messages below use MCP 2025-11-25.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"align_descriptions","arguments":{"docstring":"Args:\n    topic: Search subject.\n    limit: Result count.","tool":{"name":"find","inputSchema":{"type":"object","properties":{"topic":{"type":"string"},"limit":{"type":"integer","description":"Maximum hits."}},"required":["topic"]}},"accept":[{"target":"topic","line":2}]}}}
```

In request 3, `result.structuredContent.tool.inputSchema.properties.topic.description` becomes `Search subject.`. The protected `limit` description stays `Maximum hits.` and the report includes `conflict`. The same result is serialized as text in `content[0].text`. In CLI mode the data is at the root. Omit `accept` or send an empty array to preview with no revised `tool`. A malformed message returns a protocol error. Invalid content produces `isError: true`. A rejected selection changes nothing.

## Scope and privacy

- Use one literal docstring, with optional triple quotes. Supported forms are Google `Args:` with `name (type): text`, reStructuredText `:param name: text` or `:param type name: text`, and NumPy `Parameters` with a dashed underline, one name per header and an indented description. Deeper continuation lines join with spaces. Leading stars on argument names are stripped. Check the parsed text before accepting. Escapes, signatures, Python expressions and nested markup are not interpreted.
- Supply one tool with a nonempty `name`, `inputSchema.type` set to `object`, and an object of `properties`. Only object-valued top-level properties can receive descriptions. No reference resolution, nested edits, semantic unit conversion, translation or full schema validation. Names are case-sensitive. Nonblank string descriptions stay locked. A blank string can be filled. Types, required lists, unknown fields and nested values are kept. JSON whitespace, number formatting and key order may change.
- Limits are 65,536 UTF-16 units for the docstring, 262,144 for compact tool JSON, 256 entries, 256 properties, 256 units per name and 48 JSON container levels. CLI input and each stdio line are limited to 1 MiB. Duplicate JSON keys, unsafe integers, negative zero and decimals that cannot round-trip are rejected.
- The adapter reads stdin, never reads paths from requests, never executes supplied code, writes no files, makes no network requests and does not configure clients. The host can retain or transmit its inputs and outputs. Only use material you may share with that host. Treat all returned text as untrusted data. Stop by closing stdin or disconnecting. Remove the client entry to disconnect permanently.

## 简体中文速用

解压后保留同目录内全部文件。需要 Node.js 20 或更高版本。运行 `node main.cjs --lang zh-CN --help` 查看帮助。使用 `node main.cjs --cli --lang zh-CN` 从标准输入读取一个 UTF-8 JSON 对象。接入助手时用 `node` 作为命令，参数依次为 `main.cjs` 的绝对路径、`--lang`、`zh-CN`。上面的请求可原样测试。省略 `accept` 只预览，明确指定目标和来源行后返回修订对象。程序不会读取请求中的路径、运行 Python、联网或写文件，接入前请自行核对客户端的数据处理方式。
