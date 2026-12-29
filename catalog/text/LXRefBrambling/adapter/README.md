# LXRefBrambling 0.1.0 · local MCP server

Link Markdown figures, tables and headings in an assistant workflow. This folder is self-contained. It needs Node.js 22+ and has no npm dependencies.

## Start with a client

1. Extract the entire adapter ZIP. Keep `main.cjs`, `core.cjs`, this guide and `LICENSE` together. Check `node --version`.
2. Add a local **stdio** server in your MCP client. Use `node` as the command and the absolute path of the extracted `main.cjs` as one argument. If the client cannot locate Node, use its full executable path. For clients using an `mcpServers` object, replace the placeholder below. On Windows you can use forward slashes inside JSON strings.
3. Reconnect the client and confirm that `lxrefbrambling_compile` appears. Submit the arguments below. Save the returned Markdown separately from the marked source.

```json
{
  "mcpServers": {
    "lxrefbrambling": {
      "command": "node",
      "args": ["<absolute path to the extracted main.cjs>"]
    }
  }
}
```

```json
{"markdown":"See [@fig:delta].\n\nDelta profile {#fig:delta}","language":"en"}
```

Expect `[Figure 1](#fig-delta)` and a matching `<a id="fig-delta"></a>`. Use `language` with `en` (default) or `zh-CN`. The server only generates labels in the selected language. It does not translate text.

Place one `{#sec:name}` at the end of a heading that starts with `# ` through `###### `. End an image line or caption with `{#fig:name}` or `{#tbl:name}`. Leave a blank line between a table caption and its table. Cite with `[@sec:name]`, `[@fig:name]` or `[@tbl:name]`. Keys start with a Unicode letter or number. Continue with letters, numbers, combining marks, underscores or hyphens up to 64 characters. Numbering is flat and separate by type. Each key keeps the same target when moved. Reorder the marked source and call the tool again.

## Test without a client

Run `node main.cjs` in this folder. The process waits silently for newline-delimited UTF-8 JSON-RPC. Send one complete line at a time, including the final newline. The initialized notification has no reply. End input or press Ctrl+C to stop.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"writer","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxrefbrambling_compile","arguments":{"markdown":"见[@tbl:site]。\n\n站点 {#tbl:site}","language":"zh-CN"}}}
```

The result has identical data in `structuredContent` and a JSON text item. It contains `markdown`, `index.definitions`, `index.references` and `issues`. Source lines and columns start at 1. UTF-16 offsets use [start, end). Diagnostics including `missing`, `duplicate`, `collision`, `ambiguous`, `heading`, `position` and `invalid` preserve unresolved text. They are successful inspections. Review them before sharing. Malformed JSON, unsupported methods and invalid argument types return JSON-RPC errors. Exceeding the document limit or including NUL returns `isError: true`.

## Limits and privacy

The protocol version is 2025-11-25. A line may contain up to 4 MiB, including JSON encoding. Input is limited to 500,000 UTF-16 units and 5,000 recognized markers. The scanner handles common Markdown code and hand-written links. Complex nested Markdown, multiline HTML attributes and renderer-specific slugs need manual review. Use a renderer that preserves HTML IDs. Output is unsanitized Markdown, so treat it as untrusted text.

This tool accepts inline text only. It does not fetch links, open manuscript paths, write documents or log requests. The client decides how to handle content and may send it to an external provider. Check that policy before sharing sensitive work. Remove the server from the client to disable it.

## 简体中文

解压全部文件，在支持本地 stdio 的客户端添加服务。命令为 `node`，唯一参数为解压后 `main.cjs` 的绝对路径，需要 Node.js 22 或以上版本。重连后调用 `lxrefbrambling_compile`，参数 `markdown` 是源稿全文，`language` 可填 `en` 或 `zh-CN`，默认英文。上方最后一条请求是可直接测试的中文示例。

在图片或表题行末加 `{#fig:map}` 或 `{#tbl:site}`，井号标题行末用 `{#sec:area}`，正文写 `[@fig:map]` 等。返回编号文稿、索引和问题列表。请保留带标记的源稿，重排后再次调用。每稿最多 500,000 个 UTF-16 单元、5,000 个标记，每条消息最多 4 MiB。服务只处理传入文本，不联网、不写文件。助手客户端可能把内容传给其他服务，请先核对客户端的数据处理方式。
