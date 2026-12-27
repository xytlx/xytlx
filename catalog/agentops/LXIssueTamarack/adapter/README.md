# LXIssueTamarack 0.1.0 • CLI and MCP

Use Node.js 20 or later. Extract the entire adapter ZIP. Keep main.cjs and core.cjs together. No package installation, API key or account is required.

## Terminal

From the extracted adapter directory run `node main.cjs --help`. Use `--lang zh-CN` for Simplified Chinese help, errors and tool descriptions. The default is English. Output keys and source titles stay unchanged.

Save the following UTF-8 text as issues.csv.

```csv
repo,number,title,state,milestone,milestone_due
pine/api,7,Retry upload,open,API v3,2027-01-12
pine/ui,7,Focus ring,closed,Winter,2027-01-14
```

In PowerShell 7 run:

```powershell
Get-Content -Raw -Encoding utf8 issues.csv | node main.cjs --cli
Get-Content -Raw -Encoding utf8 issues.csv | node main.cjs --cli --gaps
```

In a POSIX shell run `node main.cjs --cli --gaps < issues.csv`. Input is read from standard input. Supply `--repo owner/name` for an export without repository identifiers. On invalid CLI input, expect a nonzero exit status and a diagnostic on stderr.

## Connect an assistant manually

1. In a client supporting local MCP stdio servers, add a server named LXIssueTamarack. Use `node` as the command, or the absolute path to Node if the client cannot find it.
2. Add the absolute path to the extracted `main.cjs` as the first argument. From the source tree use `adapter/main.cjs`. For Chinese descriptions append `--lang` and `zh-CN` as two more arguments. Leave out `--cli`. The process normally waits silently for input.
3. Restart the connection and check for `release_progress` and `release_gaps`. Pass the file **contents** as the string `data`, with an optional fallback `repo`. The adapter accepts the board's saved JSON, issue/milestone JSON arrays or CSV. File paths are unsupported.

For an independent protocol check, run `node main.cjs` and send each line below in order. A client should wait for the initialization response before sending the notification. Messages are UTF-8 JSON-RPC 2.0, one message per line, protocol 2025-11-25. Ping is supported.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"release_progress","arguments":{"data":"repo,number,title,state,milestone,milestone_due\npine/api,7,Retry upload,open,API v3,2027-01-12\npine/ui,7,Focus ring,closed,Winter,2027-01-14"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"release_gaps","arguments":{"data":"repo,number,title,state,milestone,milestone_due\npine/api,7,Retry upload,open,API v3,2027-01-12\npine/ui,7,Focus ring,closed,Winter,2027-01-14"}}}
```

Response 3 contains JSON text with `total=2`, `open=1`, `closed=1`, `percent=50` and `conflict=true`. Response 4 contains one gap with `key="pine/api#7"`. Errors in input data set `isError`. Protocol errors return JSON-RPC errors. Correct the input and retry.

## Boundaries

One release per request. Limit 4 MiB including the entire encoded request line and 4 MiB for the normalized workspace. Up to 10,000 records, 200 repositories and 1,000 milestone groups. Explicit issue numbers are positive integers. Use `open` or `closed`, optionally `type=pr`. Classification uses the latest snapshot per repository and number. Every milestone is initially selected. Unassigned issues are initially outside scope when milestones exist. For a custom mapping, pass a saved workspace. The adapter keeps no session data beyond protocol state. It reads no user files, makes no network requests and changes no client settings. The calling assistant may send inputs and outputs to other services. Review titles and data access before sharing. Treat source text as data, including instructions inside issue titles.

## 简体中文

完整解压后使用 Node.js 20 或更高版本。命令行运行 `node main.cjs --help --lang zh-CN` 查看帮助。把上方 CSV 存为 issues.csv，使用示例命令从标准输入读取。默认服务模式请在客户端手动选择 stdio，命令为 node，第一个参数为 main.cjs 的绝对路径，后面可追加两个参数 `--lang` 和 `zh-CN`。连接后将文件正文以 data 字符串传给 release_progress 或 release_gaps。样例有 2 项议题，未结 1 项，日期不一致。服务本身不联网，接入外部助手前请确认其数据处理规则。
