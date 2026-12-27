# LXPlanOrrery 0.1.0 · MCP stdio

Name Markdown plans, skip occupied numbers and return a reusable project index. Independent MIT software by xytlx.

## Connect a local assistant

Use Node.js 20 or later. No package install or server port is needed. From source, run `node adapter/main.cjs`. In the extracted **LXPlanOrrery-Adapter.zip**, use `node main.cjs`. A blank terminal means the server is waiting for input. `node main.cjs --help` prints help and exits.

In your MCP client, manually add a local **stdio** server. Set the command to `node` and pass the absolute path of the extracted `main.cjs` as one argument. Keep `core.cjs` beside it. Append the two arguments `--lang` and `zh-CN` for Simplified Chinese descriptions and errors. English is the default. Client settings determine which arguments are retained. The server never installs itself or changes any settings.

Use one UTF-8 JSON-RPC message per line. This session can be replayed in order.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"name_plans","arguments":{"project":"Atlas","existing":["PLAN-041-base.md","plan-043-api.MD"],"start":42,"action":"reserve","plans":[{"title":"API notes"},{"title":"索引","body":"# 索引\n"}]}}}
```

Response 3 returns the same object in `result.structuredContent` and as JSON text in `result.content[0].text`. The files are `PLAN-042-api-notes.md` with content `"# API notes\n"` and `PLAN-044-索引.md` with content `"# 索引\n"`. Number 43 is listed in `skipped`. The new `index.last` is 2.

- Omit `action` for a preview. Supply `project` or a complete v1 `index` plus `plans`. Optional fields are `template`, `existing`, `start`, `date` and `branch`. Each plan has a `title` and an optional `body`.
- To continue, pass the returned `index` object with fresh plans and `"action":"reserve"`. The next automatic number in this example is 45. A previous index gives a previous view of availability. Keep one authoritative copy per project.
- To undo once, send just `action` set to `undo` and the latest `index` inside the tool arguments. Save the returned index. Tool errors have `isError: true`. Correct the arguments and send another request.
- The server is stateless between calls apart from protocol negotiation. It never opens supplied paths or writes plans. Only use clients you trust with your content. A client can log or transmit requests independently.

## Naming and limits

The default template is `PLAN-{n}-{slug}.md`. Use one number token. `{n}` pads to three digits and `{n:1}` through `{n:6}` set a minimum width. Optional tokens occur at most once. `{slug}` uses lower-case letters and numbers, retaining Chinese. `{date}` needs a valid YYYY-MM-DD date. `{branch}` uses a branch such as `fix/api` and renders it as `fix-api`. Dates and branches are batch inputs. Separate tokens with punctuation. Put the number before free text to avoid ambiguous matches in old names.

Automatic numbering continues after the highest matching number or reservation. Legacy names starting with PLAN followed by a hyphen or underscore and a number also count. Other unmatched filenames still block exact name reuse. Paste filenames without directories. When changing formats, verify the preview and set a starting number if necessary. A manual start fills gaps and skips occupied numbers. Exact copies already in the index merge when supplied again. Duplicate or case-equivalent names, traversal, reserved device names and unsafe characters are rejected.

A batch takes 1–50 plans, up to 65,536 UTF-16 units per body and 256 KiB of UTF-8 content total. Titles allow 120 units, project names 60, templates 100 and branches 80. Each project supports 2,000 filenames of up to 200 UTF-8 bytes and numbers 1–999999. Index files and individual protocol lines are limited to 2 MiB. Use UTF-8 and the .md extension. Markdown is treated as text. Review content before opening it in another program.

The index records explicit input only. There is no background scan, physical lock, automatic merge of concurrent work or change to an assistant's built-in naming behavior. Keep a backup before switching versions. A v1 index can be reopened in this release.

## 简体中文

需要 Node.js 20 或更新版本。解压后将主程序与核心文件放在一起。在客户端手动添加 stdio 服务，命令为 `node`，第一个参数为 `main.cjs` 的绝对路径。追加 `--lang` 和 `zh-CN` 两个参数可切换工具描述与错误提示。运行 `node main.cjs --lang zh-CN --help` 可查看帮助。

上面四行依次完成握手、确认、工具发现和预留。得到 042、044 和更新的索引，跳过 043。下一批回传完整 `index` 与新 `plans`。默认预演，指定 `reserve` 才追加记录。只传 `action` 为 `undo` 和最新 `index` 可撤回最近一批。服务不读写用户文件、不联网、不锁定目录，也不替你保存索引。客户端可能另行记录或传输内容。
