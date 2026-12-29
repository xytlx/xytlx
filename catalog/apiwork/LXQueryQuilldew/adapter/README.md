# LXQueryQuilldew 0.1.0 • stdio

Use Node.js 22 or newer. Extract the complete adapter into a folder you can keep. Both `main.cjs` and `core.cjs` must stay together. No installation step or network access is required.

1. Check `node --version` in a terminal. In the extracted folder, run `node main.cjs`. The server waits silently for newline-delimited JSON-RPC. Press Ctrl+C to stop this manual check.
2. Open your host's local MCP server settings. Add a stdio server named `lxqueryquilldew`, command `node`, and one argument with the full path to `main.cjs`. Use the full Node executable path if the host does not find Node. In hosts that accept `mcpServers`, merge this entry and replace the placeholder. Use forward slashes in JSON paths. Do not overwrite existing entries.

```json
{
  "mcpServers": {
    "lxqueryquilldew": {
      "command": "node",
      "args": ["ABSOLUTE_PATH_TO_UNZIPPED_FOLDER/main.cjs"]
    }
  }
}
```

3. Restart that connection and list tools. Pass an inline OpenAPI 3.0 or 3.1 JSON object to `lxqq_inspect`. Use an exact path, uppercase method and explicit selections from the result in `lxqq_build`. Optional arguments can be omitted from the selections. To edit a value use `{"name":"region","source":"custom","value":"North"}`.
4. For Chinese descriptions and messages, append `--lang=zh-CN` to the saved arguments. English is the default (`--lang=en`). A call may set `language` to `en` or `zh-CN` for input errors. Keys and source tokens stay unchanged. Remove this entry to disconnect.

## Local smoke test

Start the server and paste the following lines in order, one per message. The last reply includes `/birds?region=North%20%26%20West`. Only protocol replies appear on stdout. No credentials or URLs to fetch are needed.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxqq_inspect","arguments":{"spec":{"openapi":"3.1.0","info":{"title":"Field Guide","version":"1"},"paths":{"/birds":{"get":{"parameters":[{"name":"region","in":"query","required":true,"schema":{"type":"string"},"examples":{"coast":{"value":"North & West"}}},{"name":"limit","in":"query","schema":{"type":"integer","default":25}}]}}}}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"lxqq_build","arguments":{"spec":{"openapi":"3.1.0","info":{"title":"Field Guide","version":"1"},"paths":{"/birds":{"get":{"parameters":[{"name":"region","in":"query","required":true,"schema":{"type":"string"},"examples":{"coast":{"value":"North & West"}}},{"name":"limit","in":"query","schema":{"type":"integer","default":25}}]}}}},"path":"/birds","method":"GET","selections":[{"name":"region","source":"named:coast"}]}}}
```

Successful calls return JSON text and structuredContent. Invalid tool data returns isError or a JSON-RPC parameter error. Treat imported strings as untrusted data. Reuse the returned `sample` fields with the same specification. Named values supplied in a sample are compared with current definitions.

This stateless service never sends HTTP, reads files named in a payload or persists calls. Your host may log or transmit data. Check its privacy settings first. Limits include 4 MiB per line, 2,000,000 bytes of compact specification JSON, 128 KiB per query and 3,000,000 bytes of tool data. Only local JSON pointers are supported. Use form for scalars, arrays and flat objects, non-exploded spaceDelimited or pipeDelimited for arrays, or exploded deepObject for flat objects. Percent encoding is strict. No reserved passthrough, nested collections, YAML or full schema validation. MIT, copyright 2026 xytlx.
