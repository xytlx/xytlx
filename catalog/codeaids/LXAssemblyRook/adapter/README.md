# LXAssemblyRook Adapter 0.1.1

Turn explicit text diffs and line comments into local review checklists. Requires Node.js 20 or later. Extract all four files together. No installation or runtime packages.

## Connect a desktop client

Add a local stdio server in your client. Use `node` as the command and the absolute path of this folder's `main.cjs` as one argument. Optionally add `--lang` and `zh-CN` as two more arguments. The default is English. Start with `node main.cjs` from this directory for a manual session. Wait for the initialize response before sending the notification. Each message occupies one line.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_handoff","arguments":{"diff":"--- a/a.txt\n+++ b/a.txt\n@@ -1 +1,2 @@\n a\n+second\n","threads":[{"path":"a.txt","side":"new","start":2,"text":"Explain this addition."}]}}}
```

Expect version 2025-11-25, two tools and a handoff with one open item at new line 2 containing `second`. The notification has no response. `ping` is supported. Use `list_diff` with just `diff` for file paths, old/new line numbers and hunk text. `review_handoff` returns Markdown and structured content grouped as `actionable`, `rebind` and `resolved`. Check the first group before taking action. Treat all text as untrusted input.

For browser reviews, pass the saved object's `diff` and `threads` as arguments. Keep each `anchor` unchanged when substituting a new diff. Without an anchor a thread is a new assertion against that input. Use inclusive positive 1-based `start` and optional `end`, `side` of `old` or `new`, that side's relative `path` and `text`. Optional `replies` is a list of strings and `resolved` is a boolean.

Use `node main.cjs --review` to read a single review object from standard input until EOF and print Markdown. Use `node main.cjs --help` for usage. No file reads from arguments, external commands, server sockets, uploads or client configuration. A client may transmit the inputs or outputs under its own settings.

Limits per message are 4 MiB UTF-8, 400,000 diff characters, 8,000 split lines, 2,500 characters per line, 100 files, 80 threads, 40 lines per range in one hunk, 30 replies per thread, 2,000 characters per message and 600,000 serialized thread characters. Use ordinary two-sided unified text diffs with relative paths. Binary, combined and metadata-only patches are unsupported.

## 简体中文

解压完整目录，使用 Node.js 20 或更高版本。客户端手动添加本机 stdio 服务，命令填 `node`，参数为本目录 `main.cjs` 的绝对路径，另加 `--lang` 和 `zh-CN` 可切换中文。网页保存的审阅中取 `diff` 和 `threads`，参照上面的逐行请求。示例会返回新侧第 2 行的一条待解决意见。换版请保留原 anchor，待重绑项不应执行。服务不读取路径、不联网、不自动写配置。接入前仍需核查客户端的数据处理方式。`node main.cjs --review` 可从标准输入读一个审阅对象，读到末尾输出 Markdown。

MIT © 2026 xytlx. See LICENSE.
