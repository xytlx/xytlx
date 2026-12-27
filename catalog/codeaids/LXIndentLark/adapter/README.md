# LXIndentLark 0.1.0 · Local adapter

Match a pasted block to the indentation of a target line without reading a file or rewriting its contents. Review the result before use. Multiline text detection is heuristic and can miss language-specific syntax.

## Connect an assistant manually

Use Node.js 20 or later. Extract the entire adapter ZIP into one folder. Configure a local **stdio** server in a compatible client with command `node` and the absolute path to the extracted `main.cjs` as its first argument. From source the equivalent is `node adapter/main.cjs`. No installation, keys, network or automatic configuration is required. A client using the following configuration shape needs its own path substituted. Forward slashes also work in Windows paths.

~~~json
{"mcpServers":{"LXIndentLark":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
~~~

Start the server from that client. Check that `match_indent` appears and provide the target and snippet as strings. To use Simplified Chinese for tool descriptions, warnings and errors, append `"--lang","zh-CN"` to the argument list. English is the default and fallback. This is independent of the browser preference. Keys, identifiers and supplied text stay unchanged. Review which data your assistant may send to its own provider.

### Test the connection

To test without a client, run `node main.cjs` inside the extracted folder. The server waits quietly for UTF-8 JSON-RPC messages. Send each line separately, waiting for initialization to return before the notification. Stop by closing stdin. Version 2025-11-25 is the supported negotiation result. The server also answers `ping`.

~~~json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"match_indent","arguments":{"target":"a\n  b","line":2,"snippet":"if ok:\n    go()"}}}
~~~

The last reply includes this value in `result.structuredContent` and a serialized copy in the first text content item. Only the first line changes because the second already has four spaces.

~~~json
{"code":"  if ok:\n    go()","analysis":{"line":2,"anchorLine":2,"level":1,"changed":1,"source":{"style":"spaces","step":4,"base":0},"target":{"style":"spaces","step":2,"mixed":false,"inferredStep":2}},"warnings":[],"protected":false}
~~~

### Input and output

- `target` and `snippet` are required strings. `line` starts at 1 and defaults to 1. The anchor is the line you would paste before. A blank line borrows indentation from an earlier nonempty line, then a later one. Spaces or tabs on a blank line form an explicit anchor.
- Optional `style` is `spaces` or `tabs`. Set `level` to 0–32 for an absolute base. `step` and `sourceStep` are target and source spaces per level, each 1–8. One tab is one level. Omit options to infer them.
- The tool removes the common margin of nonblank snippet lines and maps whole relative levels. It estimates space widths from gaps between observed margins. Alignments and skipped levels can mislead it. If necessary, specify both steps and the absolute level.
- Inspect `warnings`, `protected` and `analysis` before using `code`. A protected result contains the input unchanged. Ambiguous targets may still yield a suggestion. Errors in tool input return `isError`. No file paths, project access, code execution, network calls or writes are supported.
- Each input allows 65,536 UTF-16 units, 2,000 lines and 1,024 indentation characters per line. The output limit is 262,144 UTF-16 units. Each wire request is limited to 1 MiB. NUL and invalid Unicode are rejected.

### One-shot CLI

Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. With `--match`, supply the arguments object on stdin and close stdin. Output is one JSON object. In PowerShell, from the extracted adapter directory, try

~~~powershell
'{"target":"a\n  b","line":2,"snippet":"if ok:\n    go()"}' | node main.cjs --match
~~~

To remove, stop the client’s server entry, remove that entry and discard the extracted folder. No background service is installed.

## 简体中文

解压后保持文件在同一目录。需要 Node.js 20 及以上版本。将客户端的本地 stdio 命令设为 `node`，第一个参数为解压后 `main.cjs` 的绝对路径，之后可加两个参数 `--lang` 和 `zh-CN`。单独运行 `node main.cjs` 会安静等待协议消息。上面的四行示例可依次测试初始化、就绪、发现和调用。单次转换用 `node main.cjs --match`，参数对象从标准输入传入。帮助用 `node main.cjs --lang zh-CN --help`。

`target` 是目标文本，`snippet` 是新片段，`line` 从 1 开始。可指定绝对层级 `level`、目标方式 `style`、目标步长 `step` 和原步长 `sourceStep`。检查 `warnings` 与 `protected` 后再使用 `code`。多行文本靠启发式规则识别，无法保证覆盖所有语言。服务不联网、不读文件、不执行代码、不修改设置。请单独了解助手客户端的数据处理方式。

MIT · Copyright (c) 2026 xytlx. See [LICENSE](LICENSE).
