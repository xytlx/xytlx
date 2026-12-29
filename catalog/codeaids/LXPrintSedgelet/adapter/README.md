# LXPrintSedgelet 0.1.0 · MCP stdio

Generate printable HTML and a neutral page index from source text. Requires Node.js 22 or later and a local client that supports MCP stdio and protocol 2025-11-25. No npm install, editor extension or account is needed by this server.

1. Unzip the adapter to a new directory. Keep `main.cjs` and `core.cjs` together. In a terminal in that directory check `node --version`.
2. In the client’s local MCP settings create a stdio server. Use `node` as the command and the **absolute path to main.cjs** as its single argument. If the client cannot find Node, provide the absolute path to its executable. Paths with spaces stay in one argument.
3. For clients using an `mcpServers` object, merge this entry after replacing the placeholder. Keep existing servers. Reload the client and check the tool list.

```json
{
  "mcpServers": {
    "lxprintsedgelet": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-folder>/main.cjs"]
    }
  }
}
```

4. Invoke `lxprintsedgelet_paginate` with these arguments. Request only source you are allowed to share with the client.

```json
{
  "files": [
    {"name":"sum.js","text":"// values\nconst total = a + b;\nlog(total);","start":40,"ranges":"41-42"}
  ],
  "paper":"Letter",
  "size":12,
  "header":"Arithmetic",
  "numbers":true,
  "wrap":true,
  "separate":true,
  "lang":"en"
}
```

5. Read `result.structuredContent`. Save the decoded `html` string as a UTF-8 file ending in .html, open it in a browser and print. The example yields one page with original lines 41 and 42. The first text block also contains the same object as serialized JSON. Use a client that preserves full results. Reduce ranges if the client truncates output.

## Interface

- `files` is a required array of 1–20 objects in print order. Each needs a nonblank single-line `name` (up to 255 UTF-16 units) and nonempty `text`. No file paths are opened. Up to 200,000 UTF-16 units of text in total. No NUL. Use standard Unicode text.
- `start` is an optional first line number from 1 to 10,000,000, default 1. Optional `ranges` accepts up to 256 units. Use ascending non-overlapping numbers or inclusive pairs separated by commas, such as `4,7-12`. Empty means all. CRLF, CR and LF split lines. A final newline adds an empty line.
- Optional `paper` accepts A4 (default) or Letter. Integer `size` is 9–14 pt, default 12. Optional single-line `header` is at most 80 units. Empty uses a localized title. `numbers`, `wrap` and `separate` are booleans, all true by default. Disabling wrapping rejects over-wide lines. `lang` defaults to `en`, with `zh-CN` as the only alternative. This server is stateless.
- `files` in the result contains metadata without full input. `index` has one-based page numbers and `spans` with zero-based file index, inclusive `from` and `to`, and zero-based `firstPart` and `lastPart`. For each page, `rows` contain file labels or code. Concatenate code `raw` by file and line in page order to restore a selected line without line endings. `display` expands tabs using four-column stops. Widths are estimates for system fonts. Limit 200 pages. Paper dimensions are millimetres.
- Exchange one UTF-8 JSON-RPC message per line on stdin/stdout, at most 1 MiB per request. Initialize first. Starting `node main.cjs` manually waits for input. Close stdin to stop. Invalid parameters to the formatter return `isError`. Unknown tools and malformed protocol requests use JSON-RPC errors. No tools read arbitrary files, run code, print directly or write documents.
- Local processing only. The calling client may store, truncate or send tool data elsewhere. Inspect its privacy settings. Unregister the entry and remove the extracted copy to uninstall. [MIT](LICENSE).

## 简体中文

解压后保留两个 .cjs 文件在同一目录。使用 Node.js 22 或更高版本。在支持 MCP 2025-11-25 的客户端添加本地 stdio 服务，命令填 `node`，唯一参数填解压后 `main.cjs` 的绝对路径。重载客户端，调用 `lxprintsedgelet_paginate`，按上例传入文件名和源码正文，将 `lang` 设为 `zh-CN`。服务不会读取传入的路径，也不会执行源码。

取出 `result.structuredContent.html` 字符串并按 UTF-8 保存为 HTML。用浏览器打开打印。示例保留第 41–42 行。索引在 `index`，页结构在 `pages`，文件下标与行片段编号从 0 开始，页码从 1 开始。每次请求最多 1 MiB、20 个文件、合计 20 万个 UTF-16 码元、200 页。若客户端截断结果，请缩小行段。客户端可能记录或外传内容，请先核对其隐私设置。
