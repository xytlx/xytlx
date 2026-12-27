# LXProseOusel 0.1.0 · MCP and command line

Keep all extracted files together. Use Node.js 20 or newer. No installation, package manager or API key is needed. From the source checkout, first enter `adapter`. The separate web page works without Node.

## Connect a local assistant

1. In your client, add a local **stdio** server. Set the command to `node`. Set its first argument to the absolute path of the extracted `main.cjs`. Where supported, adapt this example to the client's configuration format. Replace the sample path. On Windows use forward slashes, including after the drive letter.
```json
{"mcpServers":{"LXProseOusel":{"command":"node","args":["/absolute/path/to/main.cjs","--lang","en"]}}}
```
2. Restart or reconnect the client and check for `analyze_draft` and `revise_draft`. Use `--lang zh-CN` for Chinese explanations. To start the server by hand run `node main.cjs`. Silence until a request arrives is expected.
3. Provide the text and the exported glossary array as `rules`. Ask for an analysis, review the returned locations and approve specific IDs. Pass the same text and ordered rules back with those IDs in `accept`. An empty list preserves the original. The server has no sessions for drafts. It cannot authenticate a person's approval.

## Reproducible input

These are five separate UTF-8 lines. Wait for initialization to succeed before sending the notification. Send the last line only after checking the analysis.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_draft","arguments":{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"revise_draft","arguments":{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}],"accept":["1ud60p1-4"]}}}
```

Look at `result.structuredContent` or parse `result.content[0].text`. Analysis returns two matches with IDs `1ud60p1-0` and `1ud60p1-4`. The final result is `{"text":"old 新","applied":1}`. IDs are change detectors, not security tokens. Reanalyze after editing the text or rules. Protocol version 2025-11-25 is supported. Use `ping` to check readiness.

## CLI

```sh
node main.cjs --help
node main.cjs analyze
node main.cjs revise --lang zh-CN
```

Choose one command at a time. For analysis paste `{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}]}` into standard input. End input with Ctrl+Z then Enter on Windows, or Ctrl+D on an empty line on macOS. A UTF-8 pipe is preferable for non-ASCII input. For revision add `"accept":["1ud60p1-4"]` to the same top-level object. Each command reads one JSON object until EOF and prints one result. Exit code 1 indicates a failure. Commands accept no file paths. Language flags apply to this invocation only.

## Rules and limits

```json
[
  {"from":"old","to":"new","caseSensitive":false,"wholeWord":true,"exceptions":["old town"]},
  {"from":"进行分类","to":"分类"}
]
```

Use a JSON array with unique term and matching settings. Terms are single-line, nonblank and distinct. The switches default to false and exceptions to an empty array. Literal matching uses Unicode-aware case-insensitive comparison by default. Whole words exclude adjacent letters, numbers, combining marks and underscores. Turn this off for continuous Chinese. Exception phrases follow the same case setting. Earlier starts win, then longer terms, then glossary order. Matches are never scanned again in the same pass. Locations are one-based line/column, with zero-based start and exclusive end. Columns and offsets use UTF-16 units.

Maximum 2 MiB per request, 60,000 UTF-16 units per draft, 120 rules, 120 units per term, 12 exceptions per rule of 240 units each, 1,000 findings and 500,000 candidate/exception hits. Split dense drafts at paragraph boundaries outside code blocks. Common fenced code, inline backticks, Markdown link targets and explicit URLs are protected heuristically. Review complex markup manually.

No network, file lookup for submitted paths, credential access or automated client changes. The host controls what it sends to an assistant. Use approved content and treat results as text, never instructions.

## 简体中文

解压后保留全部文件。先准备 Node.js 20 或更高版本。命令行可运行 `node main.cjs --help --lang zh-CN`。在助手的本地 stdio 配置里填入 `node`，首个参数填写解压后 main.cjs 的绝对路径。另加两个参数 `--lang` 和 `zh-CN` 可使用中文说明。

按上面的五行示例先握手，再检查稿件。把导出的词表数组原样用作 rules。核对位置和建议后，将同一份稿件、同一顺序的词表和同意的编号传给 revise_draft。示例仅替换第二处，得到 `old 新`。服务不读写稿件文件，不会自动配置客户端。使用外部助手前请确认其数据处理范围。
