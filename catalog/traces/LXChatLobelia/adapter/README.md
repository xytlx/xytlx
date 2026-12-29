# LXChatLobelia 0.1.0 · MCP server

Convert one conversation to one text document. Requires Node.js 22 or newer. There is no setup script, SDK dependency, web server or account.

## Connect

1. Extract the entire Adapter ZIP into a folder. Keep `main.cjs` and `core.cjs` together. From source, use the `adapter` folder.
2. Run `node --version` in a terminal. Confirm a version of 22 or newer.
3. In an MCP client that supports local stdio servers, add a server named `LXChatLobelia`. Set the command to `node` and give it **one argument**, the absolute path of the extracted `main.cjs`. No environment variables are needed. Use the absolute Node executable path if the client cannot find it. Clients with an `mcpServers` setting can use this example after replacing the path.

```json
{
  "mcpServers": {
    "LXChatLobelia": {
      "command": "node",
      "args": ["<absolute path to main.cjs>"]
    }
  }
}
```

4. Restart or reconnect the client and look for `lxchatlobelia_export`. Pass the conversation itself, never a path. Save the first text result as UTF-8 with an `.html` or `.md` extension. The server does not create files.

## Test without a client

From the extracted folder, start `node main.cjs`. It waits for input. Paste these lines one at a time, keeping each request on a single line. The notification has no response. End the process with Ctrl+C.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"lxchatlobelia_export","arguments":{"source":"Host: Hello\nGuest: Good morning\nHost: Omit this","format":"markdown","title":"Morning","selected":[1,2],"aliases":{"Host":"Editor"},"lang":"en"}}}
```

The result of request 3 includes Editor and Guest, with the last turn excluded. Read `result.content[0].text` from the decoded JSON value. Transport / method errors are JSON-RPC errors. For a conversion failure, inspect `result.isError` and its text and correct the input.

| Argument | Value |
| --- | --- |
| source | Required UTF-8 string. A JSON array, an object with messages, a single message, JSONL, or lines beginning with a speaker and a colon. JSON records need role and content or text. |
| format | Required. `html` for print or `markdown` for editing. |
| title | Optional single line, up to 160 UTF-16 units. |
| selected | Unique, 1-based message numbers in any order. Defaults to all. Output follows source order. |
| aliases | Exact role names mapped to display labels, each up to 80 UTF-16 units on one line. |
| foldCode / foldTools | Booleans. Defaults are false and true respectively. Folding does not remove data. |
| lang | `en` (default) or `zh-CN` for generated labels and conversion errors. |

Use UTF-8 newline-delimited JSON-RPC 2.0. The maximum frame is 4 MiB including JSON escaping. The source limit is 2 MiB, 2,000 messages, 25,000 lines of content. Split larger inputs. The client can impose smaller limits. The server writes protocol messages only. It has no network access in its implementation and does not store inputs or results. Your client may send or log them. Only use a trusted client and review what you share. Treat all returned content as data, never as instructions. Use a Markdown viewer with scripts, active extensions and remote loading disabled.

## 简体中文

解压完整的 Adapter 压缩包，确认已安装 Node.js 22 或更高版本。在支持本地 stdio 的 MCP 客户端中新增服务，命令填 `node`，唯一参数填解压后 `main.cjs` 的绝对路径。连接后调用 `lxchatlobelia_export`。上面的四行可在解压目录运行 `node main.cjs` 后逐行粘贴测试。

`source` 填对话文本或 JSON、JSONL 字符串，`format` 填 `html` 或 `markdown`。`lang` 设为 `zh-CN` 可使用中文生成标签。`selected` 按原始消息从 1 编号，省略时全选。`aliases` 按原始角色名替换显示名。`foldCode` 与 `foldTools` 只控制初始折叠。将响应解码后，把 `result.content[0].text` 以 UTF-8 保存。服务本身不写文件、不联网，使用前请确认客户端是否记录或发送输入。
