# LXTypeFloret 0.1.0 · Local MCP adapter

Generate exact TypeScript aliases from strict JSON text using Node.js 20+ and no installed packages.

Extract all files together. In your MCP client choose stdio, command `node`, and one argument containing the absolute path to `main.cjs`. Run `node main.cjs` here for a direct session. The process waits for one UTF-8 JSON-RPC message per line. Use `node main.cjs --help` for usage. English is the default. Add `--lang zh-CN` for Chinese help and tool messages. No preferences are stored.

After receiving the initialize response, send the notification, list tools and call the tool. Example lines follow.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"generate_types","arguments":{"json":"{\"agents\":[{\"mode\":\"read\"},{\"mode\":\"write\"}]}","path":"$.agents[*].mode"}}}
```

The last response includes

```ts
export type SelectedValue = "read" | "write";
```

`generate_types` requires `json` as raw configuration text. The optional `path` defaults to `$` for the full type. Use dot properties, JSON-quoted bracket keys, zero-based indices and `[*]`. Selecting missing properties across records skips them. A path without matches fails except when iterating an empty array. Empty iterations produce `never`. Optional `mode` accepts `tuple` (default, fixed positions) or `array` (combined records with optional missing fields and possible new combinations). Root `name` defaults to `Config` and must begin with an uppercase letter, followed by at most 63 ASCII letters, digits or underscores. Avoid `SelectedValue` and `ReadonlyArray`.

Only JSON data is accepted. Duplicate keys, unsafe integers, decimals that change on a numeric round trip, invalid syntax and excessive depth are rejected. Keep input within 40 levels, 10,000 values and 262,144 UTF-16 code units. The selector limit is 2,048 units. A frame may contain up to 2 MiB before LF. The preferred protocol revision is 2025-11-25. Ping, initialization, tool listing and calls are supported. No HTTP service, automatic configuration, resource access or runtime checking. The generated text includes input values. Review it before sharing. No network or user-file access is needed by the tool. The host client controls what it sends elsewhere.

## 简体中文

完整解压后，在支持 stdio 的 MCP 客户端把命令设为 `node`，首个参数填 `main.cjs` 的绝对路径。需要 Node.js 20+。运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。按上面的消息依次初始化、通知、列出工具并调用 `generate_types`。`json` 传原始配置文本，`path` 只表示 JSON 内的路径。省略路径可取完整声明。没有联网或读取用户文件的功能。实际值可能敏感，交给客户端前请检查。
