# LXSchemaBelfry 0.1.1 · MCP stdio

Extract all adapter files together. Use a local Node.js 20+ runtime. No packages are required. Add a **stdio** server manually in your MCP client. Set command to `node` and its first argument to the absolute path of the extracted `main.cjs`. Set optional arguments `--lang` and `zh-CN` for Chinese tool descriptions and actions. English is the default. The adapter never changes client settings. A client may send data to a model or keep logs, so use a trusted client and review inputs.

From the extracted adapter directory, `node main.cjs --help` prints usage. `node main.cjs` waits for line-delimited UTF-8 JSON-RPC. From the source tree use `node adapter/main.cjs`. Only protocol version 2025-11-25 is offered. Wait for the initialize response before sending the notification. A client must support the returned version.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"trace_schema","arguments":{"documents":[{"name":"a.json","content":{"$ref":"b.json#City"}},{"name":"b.json","content":{"$defs":{"city":{"$anchor":"City","$ref":"lost.json"}}}}],"target":"a.json#"}}}
```

Expect replies for IDs 1, 2 and 3. The notification has no reply. The last result includes the following fields in both structuredContent and serialized text.

- `links[0]` resolves to `b.json#/$defs/city` with status `ok`.
- `links[1]` points at the absent `lost.json`, with status `missing`, missing kind `document` and `via: 0`.
- `tasks[0]` requests a document or base URI check. A cycle alone adds no task.

Pass JSON objects or boolean schemas in `documents[].content`. Names are unique, case-sensitive slash paths relative to a virtual root. Omit `target` for a complete inventory. Supply a name with an optional JSON Pointer or anchor fragment to trace from there. A targeted walk skips unrelated definition catalogs. Each node is visited once. Follow zero-based `via` indices backwards to reconstruct the first route. Global declarations, duplicate IDs and custom dialect notices provide collection context.

The server uses only the supplied data, without file lookup, network access, execution of input or persistent storage. Reports may include input strings, including identifiers and references. Treat them as data. Limits include 2 MiB per line, 64 documents, 1 MiB serialized document array, 96 levels, 30,000 nodes and 1,024 links. This is a static reference inspector. Dynamic scope and full schema validation are outside its scope.

## 简体中文

将适配器完整解压，准备 Node.js 20 或更新版本。手动添加本地 stdio 服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。追加两个参数 `--lang` 和 `zh-CN` 即可启用中文说明和建议。通过 `node main.cjs --lang zh-CN --help` 查看帮助。客户端需兼容 2025-11-25。示例逐行发送，先等初始化响应。第一个引用解析到 city，第二个找不到 lost.json，可由 via 回溯到第一跳。只处理显式传入的数据，不从文件名读取磁盘。客户端可能记录或转发内容，请自行核对权限和输入。
