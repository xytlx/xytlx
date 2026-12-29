# LXEmphasisLark 0.1.0 · Local MCP server

Render a paragraph as native SVG text with colored highlight bands. No npm install is needed.

1. Install or use Node.js 22 or later with full Intl support. Check `node --version` in a terminal.
2. Extract the whole adapter ZIP. Keep `main.cjs` and `core.cjs` together.
3. Add a local stdio server in your MCP client. Set the command to `node` and the single argument to the absolute path of the extracted `main.cjs`. If needed, select the Node executable by absolute path. Do not put extra quotes inside the argument. An example for clients using an `mcpServers` object follows. Replace the path before use.
4. Reconnect, list tools and call `emphasislark_render`. Running `node main.cjs` by itself waits for newline-delimited JSON on stdin. It does not open a window or a network port.

```json
{
  "mcpServers": {
    "LXEmphasisLark": {
      "command": "node",
      "args": ["/replace/with/absolute/path/to/main.cjs"]
    }
  }
}
```

### Protocol example

Send each line separately. Wait for the initialize response before the notification. An initialized notification has no response.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"emphasislark_render","arguments":{"text":"Rain falls. Rain returns. 雨又来了。","marks":[{"phrase":"Rain","occurrence":2,"color":"violet"},{"start":27,"end":28,"color":"teal"}],"width":420}}}
```

Read `result.structuredContent.svg` or `result.content[0].text` as a decoded string and save it as UTF-8 `.svg`. Save `result.structuredContent.project` as a JSON object to reopen in the offline page. The server never writes a file. `counts` gives the matches per rule, `overlap` counts positions covered at least twice, and `lineCount` and `height` describe the result. Check for zero counts. Review any `result.isError` response before using the output. Malformed protocol messages return JSON-RPC errors.

### Arguments

| Key | Values |
| --- | --- |
| text | Required nonblank XML-compatible string, up to 8,000 Unicode code points. |
| marks | Up to 64 objects. Use `phrase` (1–500 code points, exact case) with optional positive `occurrence`, or inclusive `start` and `end`. |
| color inside a mark | `teal` (default), `violet`, `blue` or `green`. Later entries cover earlier ones. |
| width, size | Whole pixels, 240–1800 and 14–64. Defaults are 760 and 32. |
| leading | Line height multiplier 1.2–2.4, default 1.65. |
| face, paper | `serif`, `sans` or `mono` and `white` or `clear`. First options are the defaults. |
| language | `en` by default or `zh-CN` for tool feedback. Protocol identifiers stay unchanged. |

Indices start at 1. Omit occurrence to match every instance, including overlaps. Ranges use grapheme clusters. A CRLF pair counts once. A missing occurrence or an out-of-bounds range produces zero matches. Use LF for new paragraphs. Send at most 256 KiB per UTF-8 line. At most 512 laid-out lines are supported. Local fonts, Unicode segmentation and SVG viewer support can vary. Use a trusted client since it receives your text and may have its own retention policy.

### 简体中文

使用 Node.js 22 或更高版本。完整解压后，在客户端添加本地 stdio 服务，命令填 `node`，参数填 `main.cjs` 的绝对路径。保持同目录的 `core.cjs` 不变。重连后调用 `emphasislark_render`，把 `language` 设为 `zh-CN` 可获得中文工具错误提示。直接运行服务时它会等待读取消息。

`text` 是原文，`marks` 是规则数组。示例中的 `occurrence` 指定第二次出现，`start` 和 `end` 从 1 起并包含首尾。请把 `structuredContent.svg` 的字符串值保存为 SVG，把 `structuredContent.project` 对象保存为 JSON。服务不联网、不写文件，客户端是否保存内容取决于其自身设置。
