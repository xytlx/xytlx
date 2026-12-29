# LXProcAgave 0.1.1 · CLI and MCP

Compare two supplied snapshots and review surviving workers. Node.js 20 or newer is the only runtime. Extract the entire adapter archive together. In a source checkout, change to the `adapter` folder. No installation step, package manager, account or network access is needed.

## First run

```text
node main.cjs --help
node main.cjs example
node main.cjs example | node main.cjs compare
node main.cjs example | node main.cjs compare --lang zh-CN
```

The sample should produce 2 candidates totaling 436207616 bytes. For your own input, send one UTF-8 JSON object to the standard input of `node main.cjs compare`. On PowerShell 7, use `Get-Content -LiteralPath pair.json -Raw -Encoding utf8 | node main.cjs compare`. In a POSIX shell use `node main.cjs compare < pair.json`. The shell reads your chosen file. The adapter accepts no paths.

```json
{
  "before": {
    "captured": "2026-05-01T12:05:00Z",
    "processes": [
      {
        "pid": 10,
        "ppid": 0,
        "started": "2026-05-01T12:00:00Z",
        "name": "host",
        "rss": 30,
        "unit": "MiB",
        "project": "bay"
      },
      {
        "pid": 21,
        "ppid": 10,
        "started": "2026-05-01T12:00:00Z",
        "name": "ink-mcp",
        "rss": 12,
        "unit": "MiB",
        "project": "bay"
      }
    ]
  },
  "after": {
    "captured": "2026-05-01T12:15:00Z",
    "processes": [
      {
        "pid": 21,
        "ppid": 10,
        "started": "2026-05-01T12:00:00Z",
        "name": "ink-mcp",
        "rss": 16,
        "unit": "MiB",
        "project": "bay"
      }
    ]
  },
  "host": 10,
  "session": "bay",
  "tools": [
    "ink-mcp"
  ]
}
```

Use two captures of the same boot and scope, spanning session closure. Use an ISO date-time including seconds and Z or a numeric offset with a colon. Limit fractions to milliseconds. Use unique positive PIDs, 0 for a root's parent, a bare process name, integer resident memory in B, KiB, MiB or GiB, and optionally a user-assigned project alias. Use the original host PID, closed alias and 1–32 exact tool names. Each side allows 1,000 rows. The entire message is limited to 1 MiB. Exclude command lines, secrets, account identifiers, paths and environment data. Names and tags are up to 64 characters. Start with a letter, digit or underscore. Additional characters can include spaces and `._+@-`.

## Connect manually

Add a local stdio server in a client supporting MCP 2025-11-25. Choose `node` as the command and the full path to the extracted `main.cjs` as a single argument. Append the two arguments `--lang`, `zh-CN` for Chinese descriptions and checks. English is the default per launch. No credentials or environment settings are required. Confirm the tool list and send the object above to `compare_snapshots`. A server started as `node main.cjs` waits silently for newline-delimited JSON-RPC. Send these lines in order, waiting for initialization before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_snapshots","arguments":{"before":{"captured":"2026-05-01T12:05:00Z","processes":[{"pid":10,"ppid":0,"started":"2026-05-01T12:00:00Z","name":"host","rss":30,"unit":"MiB","project":"bay"},{"pid":21,"ppid":10,"started":"2026-05-01T12:00:00Z","name":"ink-mcp","rss":12,"unit":"MiB","project":"bay"}]},"after":{"captured":"2026-05-01T12:15:00Z","processes":[{"pid":21,"ppid":10,"started":"2026-05-01T12:00:00Z","name":"ink-mcp","rss":16,"unit":"MiB","project":"bay"}]},"host":10,"session":"bay","tools":["ink-mcp"]}}}
```

Read `result.structuredContent`. In this request PID 21 persists, 1 candidate uses 16777216 bytes and the net change is −27262976 bytes. Its parent is missing. The review asks for a follow-up observation. This cannot establish a leak. An unrecognized tool yields a JSON-RPC error. Invalid snapshot fields return `isError: true`. Correct the request and retry.

The adapter never inspects or changes processes, writes data, logs inputs or configures clients. Your client may retain or forward tool arguments and results. Use synthetic or redacted data only. End the connection by closing stdin. Keep the MIT notice with redistributed copies.

## 简体中文

完整解压后在此目录运行 `node main.cjs --help --lang zh-CN`。运行上面的 example 管道可试用。compare 从标准输入读取一对 JSON 快照，输出完整 JSON 报告。手动接入 MCP 时选 stdio，命令填 node，参数依次填 main.cjs 的绝对路径、--lang、zh-CN。向 compare_snapshots 传入上面的对象即可。示例请求得到一个候选，占用 16 MiB。适配器不操作进程，不保存输入。请核实所用客户端的数据处理方式。
