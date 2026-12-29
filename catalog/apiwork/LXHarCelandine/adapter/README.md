# LXHarCelandine 0.1.0 · stdio

Use Node.js 22 or newer. Keep main.cjs and core.cjs together. No install step, local listener, network access, authentication or server-side file access is required.

1. Extract the adapter ZIP to a folder you control.
2. Open a terminal there. Check `node --version` and run `node main.cjs`. Silence means the service is waiting for a JSON-RPC message. Press Ctrl+C to leave this manual check.
3. In your MCP client, add a local stdio server. Use `node` as the command and the absolute path to the extracted main.cjs as one argument. If your client accepts JSON, replace the example path below with the actual path. Use forward slashes on Windows as well.
4. Restart the connection, select `lxharcelandine_convert` and provide the text of a run. Check the report before saving the `har` value as a .har file.

```json
{"mcpServers":{"lxharcelandine":{"command":"node","args":["/path/to/adapter/main.cjs"]}}}
```

Pass `--lang=zh-CN` as a second argument for Chinese tool descriptions and default messages. English is the fallback. An explicit `language` of `en` or `zh-CN` selects the report language for one call. The adapter never stores preferences.

### Tool arguments

```json
{"text":"{\"method\":\"GET\",\"url\":\"https://shop.example/cart\",\"startedDateTime\":\"2026-06-18T09:41:12Z\",\"durationMs\":136,\"response\":{\"status\":200}}","includeBodies":false,"language":"en"}
```

The text holds a single JSON record, array, or one object per line. Supply an absolute HTTP(S) URL, method, timestamp with zone, response status (100–599) and durationMs. Instead of a total, send timings with nonnegative millisecond send, wait and receive values. Optional blocked, dns and connect count toward the total. ssl is part of connect. With only a total, the HAR wait slot contains that total with zero send/receive placeholders. Optional headers on either side use string maps or arrays of name/value objects. Both bodies must be strings if present. Optional httpVersion applies to both sides.

All query and header values are masked. URL credentials and fragments are removed. Names and paths remain visible. Only set includeBodies to true with permission to share raw bodies. The host receives the original input and the entire tool result and may keep logs. Use a trusted local client. No URL is fetched.

Protocol 2025-11-25 uses UTF-8 JSON-RPC 2.0, one message per line, up to 4 MiB per input frame. UTF-8 text is limited to 2 MiB and 2,000 records. Send initialize, notifications/initialized, tools/list and tools/call. Both structuredContent and its serialized text contain har and report. A partial conversion includes errors per skipped row. With no usable entries, isError is true. Correct invalid arguments using tools/list. If the host truncates a result, send smaller batches.

### 简体中文

解压后保持两个 cjs 文件在同一目录。使用 Node.js 22 或更高版本，在 MCP 客户端添加 stdio 服务，命令填 node，首个参数填 main.cjs 的完整路径。可添加第二个参数 `--lang=zh-CN`。重新连接后，选择 `lxharcelandine_convert`，按上例传入 text 和 language。只传入获准处理的内容，客户端可能保留原始输入及结果。默认隐藏头字段值、查询参数值与正文。缺少时间的记录会跳过。检查 report 后，将 har 对象另存为 .har 文件。服务不会主动访问网址或写文件。
