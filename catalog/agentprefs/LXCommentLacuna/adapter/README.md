# LXCommentLacuna 0.1.0 · MCP stdio

Extract **LXCommentLacuna-Adapter.zip** and keep the files together. Install nothing from the archive. In your MCP client's local stdio settings, choose `node` as the command, then supply the absolute path to the extracted `main.cjs` as one argument. Node.js 20+ must be on the client's PATH. For Chinese help, descriptions and errors, add `--lang` and `zh-CN` as two more arguments. English is the default. The adapter has no preference file.

Run `node main.cjs --help` in the extracted directory for a summary. With no flags, `node main.cjs` waits for newline-delimited JSON-RPC on stdin. It only replies on stdout. No prompts, network, configuration discovery, subprocesses or file operations on your data. The client decides what it sends to a model. Avoid passing secrets.

- Use `jsonc_convert` with a single string argument `text` to receive `json` and `comments`.
- Use `jsonc_edit` with three strings, `text`, `path` and `replacement`. The last one is the exact JSON token, including quotes for strings. It cannot include surrounding whitespace, comments or containers.
- The reply includes a JSON text block and matching `structuredContent`. The change spans zero-based UTF-16 offsets in the original, start inclusive, end exclusive. Errors in configuration text return `isError`. A bad request shape returns a protocol error. Each request stands alone.

### Reproducible exchange

Send each line with LF, waiting for the initialize response before continuing. The client must support the returned protocol version `2025-11-25`. The server also handles `ping` and `tools/list`. The frame limit is 2 MiB.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"jsonc_edit","arguments":{"text":"{/* note */\"a.b\":[1,],}","path":"$[\"a.b\"][0]","replacement":"42"}}}
```

Expected `result.structuredContent` for request 2

```json
{"jsonc":"{/* note */\"a.b\":[42,],}","json":"{\n  \"a.b\": [\n    42\n  ]\n}","comments":1,"change":{"path":"$[\"a.b\"][0]","start":18,"end":19,"before":"1","after":"42"}}
```

### Limits

JSONC here means JSON plus `//` and non-nesting `/* … */` comments, optional trailing commas and an optional initial BOM. Quoted keys are required. Duplicate keys after decoding, unpaired surrogates, unterminated comments and numbers outside the finite JavaScript range are rejected. Numbers including large integers retain their original spelling. Downstream readers may round them.

The text and edited result are each limited to 262,144 UTF-16 code units, 64 levels below the root and 10,000 values including containers. A path can contain up to 4,096 units. Use `$.agent.timeout`, `$.tools[0]`, `$["a.b"]`, `$["中文"]` or `$` for a root scalar. Array indexes start at zero. Direct path edits only replace existing scalars. No schema checks or preference migration.

## 简体中文

解压 **LXCommentLacuna-Adapter.zip** 并把文件放在一起。需要本机 Node.js 20+。在客户端手动新增本地 stdio 服务，命令填写 `node`，第一个参数单独填写解压后 `main.cjs` 的绝对路径。客户端必须能找到 Node。需要中文工具说明和错误提示时，再加两个独立参数 `--lang`、`zh-CN`。未指定或无效时用英文。服务不写偏好文件，与网页语言互相独立。

解压目录内运行 `node main.cjs --help --lang zh-CN` 查看帮助。直接运行 `node main.cjs` 会等待标准输入。每行一个 UTF-8 JSON-RPC 消息，以 LF 结尾，每行最多 2 MiB。只支持协议 `2025-11-25`，请等初始化响应后再继续。支持 `ping`、`tools/list` 和 `tools/call`。

- `jsonc_convert` 只传字符串 `text`，返回标准 JSON 文本和注释数。
- `jsonc_edit` 传三个字符串 `text`、`path`、`replacement`。新值是单个 JSON 标量的原文，不能在外面加空白或注释。字符串值需要保留其双引号。
- 结果同时包含文本和结构化数据。原文改动范围以 UTF-16 单元从零计数，含起点、不含终点。配置无效会收到 `isError`，请求格式错误会得到协议错误。各请求相互独立。
- 此服务不联网，不扫描、读取或改写任何配置文件，也不执行传入指令。助手客户端可能将内容传给外部模型，请先删去敏感信息。

以下是可复核的合成请求。先发送第一行并等待初始化响应，再逐行发送后两行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"jsonc_edit","arguments":{"text":"{/* note */\"a.b\":[1,],}","path":"$[\"a.b\"][0]","replacement":"42"}}}
```

第 2 号请求返回的 `result.structuredContent` 为

```json
{"jsonc":"{/* note */\"a.b\":[42,],}","json":"{\n  \"a.b\": [\n    42\n  ]\n}","comments":1,"change":{"path":"$[\"a.b\"][0]","start":18,"end":19,"before":"1","after":"42"}}
```

支持 JSON、行注释、非嵌套块注释、尾逗号及文件头 BOM。键名必须有双引号。拒绝解码后重复的键、未配对代理字符、未闭合注释和超出 JavaScript 有限数值范围的数字。保留大整数等数字的原始写法，下游软件仍可能舍入。

原文和修改后文本各限 262,144 个 UTF-16 单元，根以下最多 64 层，最多 10,000 个值（含容器），路径限 4,096 个单元。普通路径用 `$.agent.timeout`，数组用 `$.tools[0]`，带点键和中文键用 `$["a.b"]`、`$["中文"]`，根标量用 `$`。路径操作只改已有标量。只检查语法，不校验特定助手的字段含义，不做配置迁移。

MIT © 2026 xytlx
