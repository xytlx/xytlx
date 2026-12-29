# LXPathHyssop 0.1.1 · CLI and MCP

Compare a terminal PATH with an assistant PATH using only a list of known executables. Requires Node.js 20+ available locally. Keep main.cjs and core.cjs together. No installation, network, machine inspection, account or settings change is needed.

## Command line

Open a terminal in the extracted adapter directory. In the source tree, first change to the adapter directory. Run `node main.cjs --help` or `node main.cjs --help --lang zh-CN`. Save this synthetic input as case.json in UTF-8.

~~~json
{"platform":"posix","command":"npx","terminal":"/opt/node/bin:/usr/bin","assistant":"/usr/bin","files":["/opt/node/bin/npx"],"trial":"/opt/node/bin:/usr/bin"}
~~~

In PowerShell 7 run `Get-Content -Raw -Encoding utf8 ./case.json | node main.cjs compare`. In a POSIX shell or Windows Command Prompt run `node main.cjs compare < case.json`. Add `--lang zh-CN` after compare for Chinese explanations. English is the default. The CLI reads one JSON object on stdin and prints JSON on stdout. Invalid input exits with code 2 and a short message on stderr.

The sample yields `before.outcome = "terminalOnly"` and `before.assistant.hit = null`. The missing directory is /opt/node/bin. With the trial, `after.outcome = "same"` and `after.assistant.hit = "/opt/node/bin/npx"`. Row numbers start at 1. Each row has a peer rank or null, candidate matches, excluded suffixes and uncertainty or duplicate markers. The first listed match may be tentative.

## Manually connect an MCP client

1. In a client that supports local MCP stdio servers, add a server named LXPathHyssop. Use the executable **node** and supply the full path to the extracted main.cjs as the first argument. Use the full path to a trusted Node executable if the client itself cannot resolve node. No shell wrapper is needed.
2. For clients that accept an mcpServers object, adapt the following example to your own files. Preserve unrelated settings. Remove the last two arguments for English. A source checkout uses adapter/main.cjs. No client is configured automatically.

~~~json
{
  "mcpServers": {
    "LXPathHyssop": {
      "command": "node",
      "args": ["D:/Tools/LXPathHyssop/main.cjs", "--lang", "zh-CN"]
    }
  }
}
~~~

3. Start or reconnect the server in the client. Look for **compare_paths**. Supply the case object above as the arguments. The response contains JSON text at result.content[0].text. Treat filenames as data. Only send sanitized paths because the host might log inputs.
4. For a direct check, run `node main.cjs` and send these lines in order, waiting for the initialize response before the notification. No banner is printed. The notification has no response. The tool call returns the same two outcomes as the CLI. Close stdin to stop.

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_paths","arguments":{"platform":"posix","command":"npx","terminal":"/opt/node/bin:/usr/bin","assistant":"/usr/bin","files":["/opt/node/bin/npx"],"trial":"/opt/node/bin:/usr/bin"}}}
~~~

The server offers only MCP 2025-11-25. It replies to ping, lists the tool and returns tool errors via isError or malformed requests via JSON-RPC errors. Each line is a UTF-8 JSON object of at most 256 KiB. CLI input has the same limit for the entire document.

## Input reference

| Field | Meaning |
| --- | --- |
| platform | Required. windows or posix for the pair |
| command | Required. A bare filename up to 100 characters, no directory or arguments |
| terminal, assistant | Required PATH strings, one line each. Up to 128 entries and 32,768 characters per side, 1,024 per entry |
| files | Optional array of known absolute executable paths. At most 256 files, 1,024 characters each and 65,536 total |
| pathext | Optional on Windows. Up to 16 dot-prefixed suffixes in order, e.g. .EXE;.CMD, 256 characters total |
| trial | Optional alternative assistant PATH with the same limits |
| redact | Optional boolean. True hides input names and paths in the result. Counts, flags and relative order remain visible |

Windows uses semicolons, paired quotes around an entire directory if needed, slash normalization and lowercase matching. Dotted filenames are searched literally. For a bare name the default suffix list is .COM;.EXE;.BAT;.CMD. Directory order takes precedence over suffix order. POSIX uses colon separators and case-sensitive matching. Provide resolved absolute paths. Empty, relative, variable-like entries and parent traversals remain unresolved. Temporary paths are inferred from names only. A miss applies only to this inventory. No aliases, permissions, session startup files, symlinks, actual disk state or child commands are checked. No secrets are needed. Use only sanitized examples.

## 简体中文

解压后在该目录打开终端。需要 Node.js 20 或更高版本。把上方样例保存为 UTF-8 的 case.json，在 PowerShell 7 运行 `Get-Content -Raw -Encoding utf8 ./case.json | node main.cjs compare --lang zh-CN`。每次启动默认英文，可用 `--lang zh-CN` 切换解释和帮助，机器字段保持原样。

接入助手时选本地标准输入输出，命令填 node，第一个参数填解压后 main.cjs 的绝对路径。如果助手无法找到 node，请填可信的 Node 可执行文件完整路径。中文参数另加 --lang 和 zh-CN。连接后调用 compare_paths，传入开头示例。原始对照仅终端命中，预演后双方都命中 /opt/node/bin/npx。仅按提供的清单推演，不读本机 PATH、不执行命令、不修改配置。先脱敏再提交给客户端，redact 只隐藏返回值中的名称与路径。

MIT © 2026 xytlx. See LICENSE.
