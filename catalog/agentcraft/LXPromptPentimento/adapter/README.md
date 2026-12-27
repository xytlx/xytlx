# LXPromptPentimento adapter 0.1.0

Use a prompt notebook from stdin with Node.js 20+. No packages, network, API key or database are required. Keep the files together. All text uses UTF-8. This directory works independently of the browser app.

## Try the CLI

```powershell
node main.cjs --help
Get-Content -Raw -Encoding utf8 example.json | node main.cjs compare
```

On macOS or Linux run `node main.cjs compare < example.json`. Expect one complete case with version 2 preferred. To start from scratch, pipe `{"title":"Desk","titleVersion":"A","prompt":"Describe."}` into `node main.cjs create`. A successful edit returns `{"book": ...}`. Pass that book in the next argument object. A rejected CLI command uses stderr and a nonzero exit code. Use `--lang zh-CN` for Chinese diagnostics and descriptions. An unknown language falls back to English.

## Connect an MCP client

Choose a local stdio server in your client. Use `node` as command and the full path to `main.cjs` as the only required argument. For clients that accept this format, substitute the real path here.

```json
{
  "mcpServers": {
    "prompt-notebook": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>"]
    }
  }
}
```

For a manual check start `node main.cjs`. Write these lines successively, waiting for the first response before the initialized notification.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare","arguments":{"book":{"format":1,"title":"Directions","kept":1,"revisions":[{"id":1,"parent":null,"source":null,"title":"First","prompt":"Explain.","frozen":true},{"id":2,"parent":1,"source":null,"title":"Short","prompt":"Explain briefly.","frozen":false}],"cases":[{"id":1,"input":"Where?","answers":[{"version":1,"text":"Turn left."},{"version":2,"text":"Left."}],"votes":[{"a":1,"b":2,"winner":2,"reason":"Shorter"}]}]},"a":1,"b":2}}}
```

Response 3 has JSON text under `result.content[0].text` with summary `{"total":1,"paired":1,"judged":1,"winsA":0,"winsB":1,"ties":0}`. The server supports MCP 2025-11-25, ping, tool discovery and calls. Malformed envelopes and arguments can produce JSON-RPC errors. Invalid state transitions return an error result with `isError: true`. The server accepts subsequent lines.

## Tool arguments

Each tool except `create` requires `book`, the complete notebook object. Every tool except `compare` returns the validated book inside the `book` field. For the browser export just that inner object. All IDs are integers starting at 1.

| Tool | Other fields | Effect |
| --- | --- | --- |
| create | title, titleVersion, prompt | New notebook with a draft |
| revise | parent, titleVersion, prompt | Append a child to an existing revision |
| freeze | version | Mark a revision frozen |
| publish | version | Freeze and select the local keeper |
| restore | version, titleVersion | Append the original text as a draft with source recorded |
| add_case | input | Add one shared input |
| answer | caseId, version, text | Record the answer for one case and version |
| vote | caseId, a, b, winner, reason | Pick the winning version ID or 0 for a tie. Empty reason is allowed |
| compare | a, b | Compare two distinct versions and return per-case answers, votes and totals |
| validate | none | Validate without modifying |

Set `replace: true` explicitly to change an answer or vote. A changed answer clears all votes involving it for that input. Pair order does not create another vote. The diff array consists of pairs with `=` for unchanged, `-` for removed from a, and `+` for added in b. Incomplete pairs have a null diff. Large edits fall back to block differences.

The service is stateless. It never runs notebook content, opens user paths or saves input. The client can retain or share your text. Keep trusted backups. Limits are 2 MiB per input message, 1 MiB per compact book, 128 versions, 256 inputs, 512 votes per input, 120 characters per name, 32,768 per prompt, input or answer and 2,000 per reason. Other clients may impose tighter limits.

## 简体中文

在解压目录运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。命令行从标准输入读入 JSON，可使用上面的示例核对第 2 版胜出。接入助手时手动选择本地 stdio，命令填 `node`，参数依次为 `main.cjs` 绝对路径、`--lang` 和 `zh-CN`。程序不写入配置，不持久化内容，也不联网。每次需传入完整 `book`，网页导入时只保存这个内部对象。客户端可能另行留存内容，请保管好明文文件。

MIT © 2026 xytlx. Independent implementation for protocol interoperability.
