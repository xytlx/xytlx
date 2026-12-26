# LXToolMarquetry 0.1.0 · CLI and stdio adapter

Convert synthetic tool definitions locally and recover names from a saved map. Extract the adapter ZIP and run `node main.cjs --help` in its folder. Node.js 20+ is required. No packages, credentials, model or network connection are needed. The adapter reads stdin, writes stdout and never runs, forwards or configures another tool.

## One-shot CLI

Run `node main.cjs convert_tools` with one UTF-8 JSON object on stdin. Supply the end of input after the object. A PowerShell example follows.

```powershell
'{"source":"mcp","target":"chat","definitions":{"tools":[{"name":"sky.read","inputSchema":{"type":"object"}}]}}' | node main.cjs convert_tools
```

Success prints one JSON value. CLI failures use stderr and a nonzero exit code. Use `--lang zh-CN` or `--lang en` for messages. The optional environment preference `LXTOOLMARQUETRY_LANG` is read when no flag is set. Unrecognized values default to English. The adapter never writes preference files. Machine fields and warning codes stay stable.

## Manual MCP connection

For a client supporting local stdio, manually choose the Node.js executable as the command. Pass the absolute path of the extracted `main.cjs` as the first argument and `--stdio` as the second. Each argument is a separate string. Alternatively, from the adapter folder start `node main.cjs --stdio`. Use an isolated client with synthetic inputs. Stop by closing stdin or disconnecting. The adapter makes no changes to client settings.

Use UTF-8 newline-delimited JSON-RPC 2.0. The server negotiates the initialization-based subset for 2025-11-25, 2025-06-18, 2025-03-26 or 2024-11-05. For other proposals it offers 2025-11-25. Disconnect if the version is unacceptable. Send the initialized notification before discovery. Only ping, tool discovery and the three operations below are available. No HTTP transport, batches, newer stateless flow, resources or prompts. Each successful call returns one text content block containing JSON. Tool processing failures set `isError`. Invalid requests produce protocol errors. Notifications have no reply.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"convert_tools","arguments":{"source":"responses","target":"chat","definitions":[{"type":"namespace","name":"atlas","tools":[{"type":"function","name":"find.star","parameters":{"type":"object"}}]}]}}}
```

## Data contract

- `convert_tools` accepts `source`, `target`, `definitions` and optional integer `limit` from 8 to 64 (default 64). Returns `definitions`, `map` and `warnings`. Use the full map unmodified. It includes the original definitions, names, zero-based index paths and version. Map keys are case-sensitive. An exported map may reveal every field in the input.
- `restore_definitions` accepts `map` and the matching output `definitions`. It regenerates and compares the conversion and returns the original tree including any envelope. Whitespace and object key order do not matter. Array order and values must match. This is a consistency check, not authentication.
- `restore_call` accepts `map` and one example `call`. It returns `path`, `indices` and `call` with the original leaf name. The target call shape, IDs and arguments are preserved. Use the separate path and indices to disambiguate identical names. An example has no dispatch semantics. A JSON-RPC tools/call request is invalid as example data.

| Format | Input definitions | Example call for this target |
| --- | --- | --- |
| `mcp` | `{"tools":[{"name":"sky","inputSchema":{"type":"object"}}]}` | `{"name":"sky","arguments":{}}` |
| `responses` | `[{"type":"function","name":"sky","parameters":{"type":"object"}}]` | `{"type":"function_call","name":"sky","arguments":"{}"}` |
| `chat` | `[{"type":"function","function":{"name":"sky","parameters":{"type":"object"}}}]` | `{"type":"function","function":{"name":"sky","arguments":"{}"}}` |

Arrays or a single tools wrapper are accepted. MCP also accepts a JSON-RPC 2.0 response with an id and a result containing tools. Resolve pagination separately. Responses input may include nested namespace objects with name, optional description and tools. Output is always flat. Each tool can include a string description. Function tools can include a Boolean strict flag. The schema root must have type object. Keywords pass through without schema evaluation, URL resolution or validation of sample arguments. Provider acceptance is outside the scope of this utility.

The `group` warning stores namespace descriptions only in the map. The `metadata` warning does the same for MCP title, outputSchema, annotations, icons, execution and _meta. The `strictMap` warning indicates that an explicit strict flag has no MCP equivalent. Without strict, function output uses false. A `strictDefault` warning highlights this choice for Responses. Unknown tool fields and unsupported types are rejected.

Names join with `__`. Runs outside `[A-Za-z0-9_-]` become one underscore. Truncation and serial suffixes resolve conflicts in input order. Flags are `prefix`, `normalize`, `cut`, `conflict` or `same`. Maximum 128 leaves, 8 namespace levels, 256 UTF-16 units per name, 262144 units of compact definitions and 48 JSON container levels in definitions. A message or CLI input is limited to 4194304 units and 64 container levels. Duplicate JSON keys, unsafe integers and values that change on decimal round trip are rejected. Convert large lists in separate batches with separate maps.

## 简体中文

解压后使用 Node.js 20 或更高版本运行 `node main.cjs --lang zh-CN --help`。命令行从标准输入读取一个 UTF-8 JSON 对象，读到输入结束后输出结果。可在当前命令中指定语言或使用环境变量 `LXTOOLMARQUETRY_LANG`。无效值回退英文，不写入偏好文件。

手动连接支持 stdio 的客户端时，将程序设为 Node.js，依次传入解压后的 main.cjs 绝对路径和 `--stdio`，中文提示可追加 `--lang` 与 `zh-CN`。不自动配置。每行一条 JSON-RPC 消息，先初始化再发送完成通知。上方给出完整示例和支持的协议版本。关闭输入即可停止。

- `convert_tools` 接收源格式、目标格式、定义和可选名称上限。输出扁平列表、可逆映射和警示代码。映射含完整源数据，请与对应结果配套保管。
- `restore_definitions` 用原映射核对转换结果，恢复原始层级。映射不能证明资料来源。
- `restore_call` 只还原目标格式的一条示例调用名，并返回原路径和从 0 开始的序号。保留参数和 ID，不执行或转发调用。

只使用合成输入。最多 128 个函数、8 层命名空间，名称上限可设 8 至 64。对象架构按值保留，不获取外部引用，不验证服务商兼容性。命名空间说明、MCP 专属元数据和无法映射的 strict 只保留在映射里并给出警示。未指定 strict 时函数输出采用 false。未知字段、不安全数字或不匹配数据会被拒绝。
