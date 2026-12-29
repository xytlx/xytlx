# LXIgnoreEspalier Adapter 0.1.1

Trace a path to the rule that hides it and test an exception without opening the repository.

## Connect a local assistant

Extract **LXIgnoreEspalier-Adapter.zip** to its own folder. Keep the files together. Use Node.js 20 or later. In a client that supports local MCP stdio servers, manually add a server named LXIgnoreEspalier. Set the command to `node` and pass the absolute path to the extracted `main.cjs` as a single argument. A typical server entry looks like this. Replace the placeholder and use the enclosing configuration your client expects.

```json
{"command":"node","args":["/absolute/path/to/main.cjs"]}
```

From source the equivalent command is `node adapter/main.cjs`. From the extracted folder it is `node main.cjs`. There is no startup banner. The server waits for one UTF-8 JSON-RPC message per line. It negotiates MCP 2025-11-25, supports ping, discovery and calls, and writes only protocol messages to stdout. Add two arguments `--lang`, `zh-CN` after the script path for Chinese descriptions, reasons and errors. English is the fallback. Protocol keys, paths, rules and data are stable. Language is per invocation.

After initialize and notifications/initialized, use tools/list or try this tools/call.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"trace_ignore","arguments":{"files":[{"file":".gitignore","text":"cache/\n!cache/index.txt"}],"paths":["cache/index.txt","cache/old.txt"],"target":"cache/index.txt"}}}
```

The first result has `blockedBy: "cache/"`, winner `.gitignore` line 1, and a skipped exception on line 2. The proposed append is shown below. Only cache/index.txt becomes visible among the two paths.

```gitignore
!/cache/
/cache/*
!/cache/index.txt
```

## Standalone CLI

Run in the extracted adapter folder. The redirection example uses a shell with stdin redirection such as bash or cmd. In PowerShell, use `Get-Content -Raw -Encoding UTF8 request.json | node main.cjs --trace` with UTF-8 output.

```sh
node main.cjs --help
node main.cjs --demo
node main.cjs --lang zh-CN --demo
node main.cjs --trace < request.json
```

Save just the arguments object for --trace as request.json.

```json
{"files":[{"file":".gitignore","text":"cache/\n!cache/index.txt"}],"paths":["cache/index.txt","cache/old.txt"],"target":"cache/index.txt"}
```

To model edits, add `"edits":[{"file":".gitignore","line":1,"text":"cache/*"}]` inside the arguments. Lines start at 1. Empty text disables a line. This edit makes the existing exception effective. Inspect `changes` for visibility changes against the original, `results` for the current trace and `proposal` for a further exception to a listed target. A visible or omitted target yields a null proposal. When previewing edits, the proposed lines assume those edits are already applied.

## Bounds and privacy

- Explicit text only. No directory walking, subprocesses, configuration changes, telemetry, network requests or file writes by the service. Your chosen client may log inputs or send them to a remote model. Supply only text you may share.
- Use 1–120 distinct repository-relative paths with / separators, at most 240 UTF-16 code units and 20 components each. Mark directories with a final slash. No absolute paths, backslashes, colons, control characters, . or .. components, or .git directories.
- Supply 1–16 unique rule files named .gitignore or e.g. src/.gitignore. Up to 48,000 code units per file, 240 total lines, 512 units per line. A request is limited to 256 KiB. Work and match caps can require smaller batches. Invalid patterns stop the trace and identify their location.
- Case-sensitive, untracked paths only. Supports rooted and directory rules, nested precedence, ! exceptions, *, **, ?, ASCII bracket sets and ranges, escaping, comments and trailing spaces. Wildcards use UTF-8 bytes. No POSIX named classes, non-ASCII ranges, index, global excludes, symlinks or filesystem discovery. No file-content search, formatter behavior or assistant instruction inheritance.
- Check the complete repository before applying suggestions. A narrower match is verified only for supplied inputs. An excluded parent must be reopened and its other children masked again. Additional .gitignore files could change the outcome. Directory targets keep children excluded.

## 简体中文

解压后用 Node.js 20 或更高版本运行 `node main.cjs --lang zh-CN --demo` 看样例。接入支持本机 MCP stdio 的助手时，命令填 `node`，参数依次填 main.cjs 的绝对路径、`--lang`、`zh-CN`。默认英文。服务等待客户端握手，启动时没有提示。使用上方的 trace_ignore 样例即可复验。服务只处理显式文本，客户端可能记录或转发内容。

MIT © 2026 xytlx. See LICENSE.
