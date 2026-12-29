# LXAsideMallow 0.1.0 · MCP stdio

Inspect Markdown alerts and convert individual blocks locally. Requires Node.js 22 or newer. No install command, dependency download, browser or account is needed.

1. Extract all files in LXAsideMallow-Adapter.zip into one directory. Keep main.cjs and core.cjs together.
2. In that directory, run `node --version`. Confirm v22 or later. Run `node main.cjs` to check startup. The process waits silently for newline-delimited requests. Stop the manual check with Ctrl+C.
3. In a client with local MCP support, add a stdio server named LXAsideMallow. Set command to `node` and supply the full path to the extracted main.cjs as one argument. Use the full Node executable path if the client cannot find Node. A client that uses mcpServers can use the following example. Replace the placeholder with the actual absolute path, using forward slashes on Windows.

```json
{
  "mcpServers": {
    "LXAsideMallow": {
      "command": "node",
      "args": ["<absolute-folder>/main.cjs"]
    }
  }
}
```

4. Restart the client connection. Call `asidemallow_inspect` with `{"markdown":"> [!tip]+ Demo\n> Example","lang":"en"}`. Then send exactly the same text to `asidemallow_convert` with `{"markdown":"> [!tip]+ Demo\n> Example","target":"github","ids":[1],"lang":"zh-CN"}`. Read the Markdown and two loss entries before saving. Check your client's privacy settings before providing private material.

## Protocol

MCP 2025-11-25. UTF-8 JSON-RPC 2.0, one message per line. Initialize, send notifications/initialized, then tools/list or tools/call. Try these four lines in order in the manual process.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"asidemallow_convert","arguments":{"markdown":"> [!TIP]\n> Keep this","target":"mkdocs"}}}
```

Both tools require markdown as literal text. Optional lang accepts en (default) or zh-CN for diagnostic messages. Conversion requires target github, obsidian or mkdocs. Omit ids to select all eligible blocks, pass [] for none, or supply unique one-based IDs from the same input. The response includes structuredContent and its JSON in a text item. Blocks include line ranges, reasons and source fields. Fences record spans. Conversion adds markdown and target. Losses report type mapping, fold removal and title movement or suppression changes. Unknown, nested and extended blocks stay unchanged. Validate arguments after isError. Protocol errors carry JSON-RPC codes.

Limits per call are 256 KiB UTF-8, 12,000 lines and 500 blocks. Request lines may contain at most 2 MiB including JSON escaping. The service has no network, document file operations, persistent preferences or input logs. It only handles text passed by the client. The client may store or transmit that text. Review output as untrusted Markdown.

## 简体中文

解压整个服务包，用 Node.js 22 或更高版本运行 `node main.cjs`。启动后会等待标准输入。支持本地 MCP 的客户端可按上例添加 stdio 服务，替换为解压后 main.cjs 的完整路径。先用 asidemallow_inspect 检查文稿，再用 asidemallow_convert 提交相同原文、目标格式和所选编号。省略 ids 时转换所有可处理项，空数组保持原样。设置 lang 为 zh-CN 可获取中文说明。服务本身不联网，不保存文稿。客户端可能记录或发送数据，请先核对其隐私设置。
