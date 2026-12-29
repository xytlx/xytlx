# LXSectionArbor adapter · 0.1.1

Split explicit Markdown or section records into bounded passages with heading paths and source ranges. Extract this entire archive together. Requires Node.js 20+ and no npm installation.

## Connect manually

In your MCP client's local stdio settings, set the executable to `node` and the first argument to the absolute path of the extracted `main.cjs`. Add `--lang` and `zh-CN` as two further arguments for Chinese descriptions and messages. Default and invalid language values use English. The server does not write settings. From the extracted directory you can also run `node main.cjs` and send the following UTF-8 lines. Wait for initialization before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"split_document","arguments":{"markdown":"# A\nOak\n## B\nFir","limit":16}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_passage","arguments":{"markdown":"# A\nOak\n## B\nFir","limit":16,"index":1}}}
```

Request 3 returns `result.structuredContent.count` of 2 with `verified` true. Request 4 returns `result.structuredContent.passage` with `index` 1, `path` ["A","B"], `range.chars` [8,16] and `text` "## B\nFir". Every tool result also includes JSON as text on success. Read failures via `error` or `result.isError`. Keep each request on one physical line. Send EOF to exit.

## Input and bounds

Use exactly one of `markdown` (literal text) and `sections` (an ordered array such as `[{"level":1,"title":"A","text":"Oak"}]`). Levels are 1–6. The text fields concatenate without separators. Blank documents, empty records and NUL characters are rejected. Up to 1 MiB of UTF-8 source, 100,000 lines, 1,024 sections, 256 Unicode code points per title and 4,096 passages. Frame limit 6 MiB. For JSON payloads above 8 MiB use `read_passage` with the same input and a zero-based `index`.

`unit` is `chars` (Unicode code points) or `bytes` (UTF-8). `limit` defaults to 320, range 4–65536. `overlap` defaults to 0 and must be smaller than the limit. All are integer counts. A requested prefix can shrink to keep a block intact or fit a code point. Oversized blocks can be cut at lines, spaces or code points. Join `text.slice(overlap.utf16)` in index order to reconstruct. Ranges are zero-based and half-open except inclusive one-based lines.

Run `node main.cjs --help` for command options. `node main.cjs --split` reads a single JSON arguments object from stdin through EOF, then writes a JSON result. No file paths, URLs, commands, network requests, document cache or client configuration. Your client may store or transmit the verbatim output.

## 简体中文

完整解压后，在助手的本地标准输入输出配置中将程序设为 `node`，首个参数填解压所得 `main.cjs` 的绝对路径。追加 `--lang` 和 `zh-CN` 两个参数可切换说明语言。需要 Node.js 20+。也可在解压目录执行 `node main.cjs --lang zh-CN --help`。

上方逐行示例先握手，随后列出工具并切分原文。请求 3 返回两片，请求 4 返回索引 1 的第二片，字符范围为 [8,16)。按索引读取需要再次提交相同的原文和参数。仅处理明确传入的内容，不读路径、不写配置、不联网。助手可能保存或外发原文。
