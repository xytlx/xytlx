# LXIconWaxbill 0.1.0 · MCP stdio

Use Node.js 22 or later. Extract the entire adapter ZIP into a folder and keep main.cjs and core.js together. No install step, server port, environment variables or credentials are required.

## Connect

1. Check `node --version` in a terminal.
2. In a client that supports local stdio tools, add a server with command `node` and one argument, the absolute path of the extracted main.cjs. Use the full path to Node if your client cannot find it. In JSON, forward slashes avoid escaping on Windows.
3. Restart or reconnect the client. Look for `lxiw_icons` in its tools. Running `node main.cjs` alone waits silently for JSON-RPC messages on stdin. End the process with Ctrl+C.

An example for clients that use the mcpServers form follows. Replace the example argument with your actual path. Each client controls its own configuration format.

```json
{"mcpServers":{"lxiconwaxbill":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

## Try a real call

Paste the following requests, one complete line at a time, into the running process. The PNG is a generated 16 × 16 test swatch.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxiw_icons","arguments":{"icons":[{"base64":"iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAFklEQVR4nGMIphAwjBowasCoAcPFAACLjkwQOJCgpwAAAABJRU5ErkJggg==","theme":"DARK","sizes":["8X8"]}]}}}
```

Read `result.structuredContent` or parse `result.content[0].text`. On success copy the icons field to your server or tool. Expect image/png, 16x16, dark, and two corrections. On failure inspect isError and the per-item messages or error. An invalid set yields no partial configuration. Protocol errors use JSON-RPC error objects.

- Supply exactly one of `icons` or `document`. In icons each item has a complete data URI in src or canonical, padded Base64 bytes in base64. Optional fields are mimeType, sizes and theme. Omit theme for both backgrounds.
- document accepts icons, serverInfo, one tool, a tools array, or initialize and tools/list results including their result wrapper. With multiple groups use the zero-based group index among entries that have icons. An omitted index returns group names for selection. Each call processes one group.
- Optional language is en by default or zh-CN. The tool normalizes declaration case, measures sizes, and checks PNG integrity. Repeated size and theme pairs require a choice. The tool never resizes or edits the original PNG.
- Limits are 24 static, non-interlaced PNGs, each at most 256 KiB and 1024 px per dimension, up to 256 tool entries, and a 2 MiB UTF-8 request line. Avoid embedded line breaks. The service implements MCP 2025-11-25 over stdio. No URL fetching, path reads from input, content logs, uploads, or saved preferences. The calling client may retain data. PNG metadata is preserved.
- Only use artwork you may share. MCP compatibility does not imply endorsement or guarantee that a client displays icons. MIT, copyright 2026 xytlx.

## 简体中文

解压全部文件，保留 main.cjs 和 core.js。使用 Node.js 22 或以上版本。在支持 stdio 的 MCP 客户端中添加命令 `node`，唯一参数填写解压后 main.cjs 的绝对路径。重新连接，查找 `lxiw_icons`。也可运行 `node main.cjs`，逐行输入上方四条 JSON，按 Ctrl+C 退出。

传入 icons 或 document 二选一，传 `"language":"zh-CN"` 返回中文诊断。每项提供 src 内嵌数据 URI 或 base64 编码的完整 PNG。多工具使用 group 指定有图标的组，从 0 开始。成功时使用 structuredContent.icons，失败时检查 report 或 error。示例会把 DARK 和 8X8 修正为 dark 和 16x16。仅处理静态非交错 PNG，每组最多 24 张，每张不超过 256 KiB、单边不超过 1024 像素，单行请求上限 2 MiB。服务不抓取网址、不按输入读文件、不保存图片。请检查原图元数据和客户端的记录策略。
