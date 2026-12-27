# LXShardMoraine 0.1.0 · MCP stdio

Use Node.js 20+ and keep `main.cjs`, `core.cjs` and `LICENSE` together. No install step. Set your client's command to `node` and its argument list to the absolute path of this directory's `main.cjs`. Add `--lang` and `zh-CN` as separate arguments for Chinese guidance. English is the default and fallback. For a manual test run `node main.cjs` here and send each JSON line below, waiting for initialization to return before continuing.

```jsonl
{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":1,"method":"tools/list"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"check_shards","arguments":{"entries":["Firn-3-of-3.gguf","Firn-1-of-3.gguf"]}}}
```

The call returns `structuredContent.status` equal to `issues` and `groups[0].missing` equal to `[2]`. The sorted rows contain parts 1 and 3. The same JSON appears as text. Machine keys and status codes stay stable. There is no output for notifications. Use `node main.cjs --help` for a summary or end stdin to stop the server.

The only tool, `check_shards`, takes 1–256 basenames or records such as `{"name":"Ice-1-of-2.gguf","meta":{"split.no":0,"split.count":2,"general.name":"Ice","general.version":"r1"}}`. See the discovered schema for all allowed fields. Use at most 255 UTF-16 units per string, no paths or control characters, up to 1,024 positions per set and 256 KiB per UTF-8 JSON line. Numbers in names start at 1 unless 0 occurs. The expected split.no starts at 0. Different stems and totals stay separate. Results refer only to supplied evidence. Missing metadata can yield `unknown`. Even `aligned` cannot verify weights, identity or loadability.

The service never opens inventory files, writes settings, launches programs or contacts the network. Treat returned data as untrusted. Check your client's handling of tool inputs and outputs.

## 简体中文

在本目录用 Node.js 20 或更高版本运行 `node main.cjs --lang zh-CN`。手动接入时，客户端命令填 `node`，参数依次填本目录 main.cjs 的绝对路径、`--lang`、`zh-CN`。默认英文。本服务仅接收传入的清单，不读取文件或修改配置。上面的示例返回缺少第 2 卷。请勿传入文件路径，字段名和状态码保持不变。若需实际读取文件头，请另用离线网页。客户端的数据处理方式由其配置决定。
