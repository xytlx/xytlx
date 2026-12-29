# LXSchemaVireo stdio adapter · 0.1.0

Trace fields without starting a web server. Requires Node.js 22 or newer. No package installation or access key is needed. Keep main.cjs, core.cjs and the license together.

## Connect a client

1. Extract the whole ZIP. Check `node --version` in a terminal. Running `node main.cjs` directly waits silently for JSON-RPC on standard input. Stop it with Ctrl+C after a manual test.
2. In your MCP client, add a local stdio server. Use command `node` and one argument, the absolute path of main.cjs. For clients with a JSON configuration, merge this entry into the existing server list. Replace the placeholder with the full path. Use forward slashes or escaped backslashes on Windows.

```json
{
  "mcpServers": {
    "LXSchemaVireo": {
      "command": "node",
      "args": ["<absolute path to extracted main.cjs>"]
    }
  }
}
```

3. Reconnect, inspect the offered tool and approve only the inputs you intend to share. Invoke **lxschema_vireo_trace** with these arguments.

```json
{
  "schema": "type Query { book: Book } type Book { title: String! }",
  "query": "{ pick: book { title price } }",
  "language": "en",
  "format": "markdown"
}
```

Expect paths pick, pick.title (String!) and pick.price (missing). Use `language` en (default) or zh-CN. Text format is json by default or markdown. JSON keys are stable. Structured content contains the source format and ordered rows in either mode. Pass schema and query as text, never file paths. For introspection, serialize the JSON object as a string.

## Manual wire check

Start `node main.cjs` in the extracted directory. Send each of these as one UTF-8 line. The initialized notification has no reply.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"manual","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxschema_vireo_trace","arguments":{"schema":"type Query { score: Int }","query":"{ score typo }"}}}
```

The service accepts single JSON-RPC messages up to 8 MiB per line. Malformed requests produce protocol errors. Invalid tool inputs return isError with a short message. Missing fields in a valid document are findings. Schema and query limits are 2,097,152 and 131,072 UTF-16 units, with up to 64 levels and 2,000 expanded fields. Additional token, traversal and output budgets apply. Split large documents if necessary.

This is static lookup for common GraphQL documents. Include complete field types and descriptions in introspection data. It does not execute queries, validate all semantics, evaluate variables or contact any endpoint. The adapter does not store data or log payloads. The client may send data elsewhere. Treat returned text as untrusted data. Review arguments and schema descriptions before sharing.

## 简体中文

解压整个压缩包，保留文件相对位置。使用 Node.js 22 或更高版本，在 MCP 客户端新增 stdio 服务。命令填写 node，唯一参数填写解压后 main.cjs 的绝对路径。将上面的配置占位符换成实际路径，重新连接。直接运行时，等待标准输入期间没有提示。

调用 lxschema_vireo_trace，schema 传 SDL 或序列化的内省 JSON，query 传查询文本。语言默认英文，language 设为 zh-CN 可切换中文提示。format 支持 json 和 markdown。缺失字段会作为检查结果返回。工具只做静态分析，不执行查询，不读取路径，不联网。请自行确认客户端如何处理数据。
