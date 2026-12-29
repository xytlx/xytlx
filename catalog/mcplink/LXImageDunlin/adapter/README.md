# LXImageDunlin 0.1.0 · MCP stdio

Requires Node.js 22 or later. No install step, network listener, filesystem lookup or working-directory dependency. Keep all files from the adapter ZIP together.

1. Extract the ZIP to a folder you control. Check `node --version` in a terminal. Use the full path to Node if your desktop client cannot resolve it.
2. In an MCP client that supports local stdio servers, add a server using the command `node` with one argument, the absolute path to the extracted `main.cjs`. For clients using an mcpServers object, merge this example into your existing configuration. Replace the path, using forward slashes or escaped backslashes on Windows. Keep existing servers.
3. Reload the client and enable **dunlin_images**. If you start `node main.cjs` in a terminal it waits for line-delimited JSON-RPC. Use Ctrl+C to stop it. Remove just the added entry to disable the server.

```json
{
  "mcpServers": {
    "LXImageDunlin": {
      "command": "node",
      "args": [
        "/absolute/path/to/adapter/main.cjs"
      ]
    }
  }
}
```

## Calling the tool

Use MCP 2025-11-25. Initialize, send notifications/initialized, then tools/list and tools/call. The following is a complete tools/call **params** object containing a 3 × 2 PNG. In a graphical tool runner use only the fields inside arguments.

```json
{
  "name": "dunlin_images",
  "arguments": {
    "source": "{\"content\":[{\"type\":\"image\",\"mimeType\":\"image/png\",\"data\":\"iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAHUlEQVR4nGNQ9cqfsvMes4Yvw/Q9D9m0A0pn7QcAS9oIBTHIse4AAAAASUVORK5CYII=\"}]}",
    "indices": [
      1
    ],
    "language": "en"
  }
}
```

* **source** is a required string. Use the contents of a result file, never a filename. A bare result with content, a response with result.content, an array of results or JSONL works. Each nonempty JSONL line must contain one result or response.
* Omit **indices** for an inventory. Read structuredContent.images or the JSON after the first line of the text response. Resubmit the same source with the desired index numbers. Numbers start at 1 and include rejected image slots. A list of 1–100 unique numbers returns standard image blocks after the text, in original order. One unavailable selection fails the entire selection. No images or an invalid selection produces isError. Invalid arguments use JSON-RPC errors.
* **language** defaults to en. Choose zh-CN for Chinese text. Keys and machine-readable issue codes are stable. The adapter is stateless, so set the language per call. To retain a preference, keep the argument in your client’s local preset.

UTF-8 line transport is capped at 24 MiB per request including escaping. Source text is limited to 16 MiB, 4,096 records and 100 image slots. Only canonical standard base64 for static image/png, image/jpeg or image/webp is accepted. Each decoded file must fit 8 MiB, 8,192 px on either axis and 16 million pixels. The per-call inspection budget is 48 million pixels, including images with a valid dimension header that fail a later check.

The server checks structure, PNG checksums and inflated row layout. It does not fully decode JPEG or WebP pixels. Verify display in a trusted local viewer. No SVG, file references or URL fetching. Only send material you may share. This process does not write logs or contact a service. Your host may store or forward tool arguments, metadata and image bytes. Client image forwarding is outside this tool’s control.

## 简体中文

解压后保留同目录的所有文件，用 `node --version` 确认 Node.js 22 或更高版本。在支持 stdio 的 MCP 客户端新增本地服务，命令为 `node`，唯一参数是解压后 main.cjs 的绝对路径。上方配置仅示范结构，需替换路径并保留已有服务。重新加载后启用 `dunlin_images`。从终端运行时程序会等候标准输入，可用 Ctrl+C 停止。

将工具返回值、响应、数组或 JSONL 的原文作为 source 字符串。上方示例可直接用作 tools/call 的 params，图形客户端只填 arguments 内的参数。language 设为 zh-CN 可返回中文，每次调用独立。第一次省略 indices 获取清单，再附同一份输入及原图序号数组，如 [1,3]。序号从 1 起且包含被拒位置。任一序号无效则整次不返回图片。有效图片按源顺序返回。

每个请求最多 24 MiB，原文最多 16 MiB、4096 条记录、100 个图块。支持静态 PNG、JPEG、WebP。单图最多 8 MiB、单边 8192 像素、1600 万像素，累计检查上限 4800 万像素。JPEG 和 WebP 只检查结构。无网络、无文件读取或日志写入，客户端可能保存或转发数据。仅处理有权使用的资料。
