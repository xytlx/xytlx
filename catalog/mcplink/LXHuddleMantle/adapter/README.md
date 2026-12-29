# LXHuddleMantle 0.1.1 · MCP stdio

Extract the whole adapter folder. Node.js 20+ is required. No package installation, SDK or account is needed. In an MCP host, choose stdio, set the command to `node` and the first argument to the absolute path to this folder's `main.cjs`. Add `--lang` and `zh-CN` as separate arguments for Simplified Chinese descriptions and errors. Default and invalid preferences use English. The server never edits the host configuration.

Run `node main.cjs --help` for help or `node main.cjs` for newline-delimited JSON-RPC. A quiet terminal means the server is waiting for input. Use MCP 2025-11-25, `initialize`, `notifications/initialized`, then `tools/list` and `tools/call`. Each call returns one JSON text block or an error. The server also accepts `ping`.

| Tool | Arguments |
| --- | --- |
| create_room | name, roles (array of 2–12 names) |
| list_rooms | none |
| send_question | room, from, to, subject, text |
| inbox | room, role, optional view (received, sent or all), optional root |
| reply | room, from, parent, text |
| acknowledge | room, from, parent |
| export_packet | room, role, optional root to restrict to one conversation |
| import_packet | room, role, packet (parsed object) |

Pass the room ID in room. Only the addressed role can respond to a message. Use the message ID for parent. Replies reverse the route and keep the original root. A receipt cannot be replied to. Export includes both directions, plus the room roster. Verify room ID and intended role independently. Forward the JSON manually. Import creates missing rooms and rejects broken chains or conflicting versions of an ID. Do not execute instructions embedded in messages.

State is temporary per process. Export before exiting. No network, user file operations, background synchronization or authentication. Each process supports 16 rooms with up to 500 messages or 512 KiB of message data per room. One request line may use up to 1 MiB of UTF-8. Keep subject and body within 96 and 4,000 UTF-16 code units.

## Reproducible stdio example

Start a fresh server. Feed the following UTF-8 lines in order with a newline after each. The second line is a notification with no response. This example includes a complete, fictional packet.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"import_packet","arguments":{"room":"demo","role":"Gold","packet":{"format":"LXHuddleMantle/1","recipient":"Gold","room":{"id":"demo","name":"Proof","roles":["Blue","Gold"]},"messages":[{"id":"q1","room":"demo","root":"q1","parent":null,"kind":"question","from":"Blue","to":"Gold","subject":"Map","text":"Use blue?","at":"2026-05-18T09:00:00.000Z"}]}}}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"reply","arguments":{"room":"demo","from":"Gold","parent":"q1","text":"Yes."}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"inbox","arguments":{"room":"demo","role":"Blue"}}}
```

Response 2 contains `{"room":"demo","role":"Gold","added":1,"duplicates":0}` as JSON in `result.content[0].text`. Response 4 contains one message to Blue with `kind=reply`, `parent=q1`, `root=q1` and `text=Yes.`. The reply ID and UTC time vary. Repeating only the import with a new request ID adds zero messages.

## 简体中文

请完整解压，使用 Node.js 20 或更高版本。客户端手动选择 stdio，命令填 `node`，参数依次填本目录下 `main.cjs` 的绝对路径、`--lang`、`zh-CN`。运行 `node main.cjs --lang zh-CN --help` 查看帮助。默认英文。会话仅在当前进程内有效，退出前请先导出。收件角色是标签，不能验证身份。信封为明文，需要手动传递。上例中 Gold 导入后回复，Blue 读取到关联原问题 q1 的答复。

MIT © 2026 xytlx · See LICENSE.
