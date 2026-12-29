# LXRoutinePlover MCP · 0.1.0

This local stdio service takes a plan as JSON, calculates duty assignments and returns text or structured data. It only responds to requests. It does not run routines, connect to a network, read plan files or save output.

## Start

1. Use Node.js 22 or newer. Check with `node --version`. Extract the entire adapter ZIP to a permanent folder. Keep `core.cjs` beside `main.cjs`. No packages are required.
2. In a client that supports MCP stdio, add a server named `plover`, set the executable to `node` and set its single argument to the absolute path of `main.cjs`. If your client uses JSON, replace the placeholder in the example. On Windows use forward slashes or escaped backslashes. The client starts the process. Running `node main.cjs` by hand waits for JSON lines.
3. Connect and select `lxplover_plan`. Use the arguments below. On January 4 Teo covers for Mo. Lea takes over on January 6. January 8 is skipped. Check results before sharing.
4. Call `lxplover_export` with the same arguments plus `"format":"ics"` or `"format":"csv"`. Save the returned content text as UTF-8 with the chosen extension. Keep ICS line endings intact.

```json
{"mcpServers":{"plover":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

```json
{
  "language":"en",
  "plan":{
    "calendarId":"studio",
    "from":"2027-01-04","until":"2027-01-10",
    "tasks":[{"id":"triage","title":"Inbox review","owner":"Mo","backup":"Teo",
              "days":[1,2,3,4,5],"start":"09:00","end":"09:45","every":1}],
    "leave":[{"person":"Mo","from":"2027-01-04","until":"2027-01-04"}],
    "handoffs":[{"task":"triage","date":"2027-01-06","from":"Mo","to":"Lea"}],
    "exceptions":[{"task":"triage","date":"2027-01-08"}]
  }
}
```

## Contract

Use MCP 2025-11-25 over newline-delimited UTF-8 JSON-RPC 2.0. Initialize the session, send notifications/initialized, then tools/list or tools/call. The argument schema is returned by tools/list. One request per line, maximum 1 MiB. Invalid calls produce JSON-RPC errors or an isError result for invalid tool inputs. No logs on stdout. The host may retain or transmit arguments. Use a trusted local client and avoid sensitive names.

- Required plan keys are `from`, `until` and `tasks`. ISO dates include both ends, 1900–2099, up to 366 days. Use 1–100 distinct task IDs for work or an empty array for a blank plan. Set a unique `calendarId` for separate teams. If omitted it defaults to `default`. Identifiers allow 1–32 ASCII letters, digits, underscores or hyphens.
- Each task requires id, title (1–96), owner (can be empty), days (distinct Monday 1 through Sunday 7), start and end (24-hour HH:MM on the same day). Optional backup, from, until and every (1–12 weeks). Intervals above one require a first date. Its Monday anchors the cycle. Names are exact, up to 48 UTF-16 units. No outer spaces or control characters.
- Optional leave, handoffs, exceptions arrays accept 500 items each. Leave covers full days. Transfers persist from date onward. An incorrect outgoing name or blank successor creates a gap until corrected or resumed with an empty outgoing name. A dated exception sets owner or skips if omitted. The backup covers an absent or missing assignee when available. Simultaneous duties for one person remain flagged. The report counts affected occurrences, up to 5,000 duties. Calendar times float in the importing client's local zone.
- Optional `changes` appends leave and handoffs from a JSON object encoded as a string or a UTF-8 CSV string (up to 524,288 UTF-16 units). Use exactly the header below. For leave, person is absent from date through until. For handoff, person is outgoing and to is incoming. The service is stateless. Send the plan each time.
- Use `"language":"zh-CN"` for Chinese output. English is the default. Structured keys and user data stay unchanged.

```csv
type,task,date,person,until,to
leave,,2027-01-04,Mo,2027-01-04,
handoff,triage,2027-01-06,Mo,,Lea
```

## 简体中文

使用 Node.js 22 或以上版本，完整解压。客户端新增 stdio 服务，命令填 `node`，唯一参数为 `main.cjs` 的绝对路径。可参考上方配置，替换示例路径。无需安装包。调用 `lxplover_plan`，按上方示例传入 plan 并将 language 改成 zh-CN。也可以直接把网页导出的 JSON 对象作为 plan。调用 `lxplover_export` 时再指定 format 为 ics 或 csv，自行保存返回的 UTF-8 文本。每次调用独立，输入单行最多 1 MiB。

日期含两端，最多 366 天，星期一到星期日用 1 至 7 表示。任务当天结束，休假整日生效。交接时交出人不一致或缺少接任人会报告缺口。例外缺省 owner 表示跳过。缺岗时采用可用替补，同一人重叠会标记。服务只响应请求，不执行任务，不联网，不读写计划文件。主机可能转发输入，请选用可信本地客户端。
