# LXDeltaStarling 0.1.0 · MCP stdio

Compare two source strings locally with Node.js 22 or newer. No package installation or server port is needed. Keep main.cjs and core.cjs together.

1. Extract LXDeltaStarling-Adapter.zip to its own folder. Run `node --version` in a terminal to check Node.
2. In your MCP client, add a local stdio server. Set its command to `node` and supply the absolute path of the extracted main.cjs as one argument. Use your client's configuration editor. If it uses an mcpServers object, replace the sample path below with your actual path. For Windows, forward slashes in JSON work with Node.
3. Restart the connection, inspect the tool list and allow a call to `delta_starling_compare` with the example arguments. Running `node main.cjs` on its own waits silently for a client.

```json
{
  "mcpServers": {
    "delta_starling": {
      "command": "node",
      "args": ["<absolute-folder>/main.cjs"]
    }
  }
}
```

## Example tool arguments

```json
{
  "before": "const cap = 3;",
  "after": "const cap = 4;",
  "syntax": "js",
  "locale": "en"
}
```

Expect one edit from 3 to 4. Both snippets are required strings and may be empty. Syntax defaults to js and also accepts json. Locale defaults to en and also accepts zh-CN. The server is stateless. Use your client's saved tool arguments for a persistent language choice. No extra arguments or file paths are accepted as options.

MCP 2025-11-25 uses newline-delimited UTF-8 JSON-RPC 2.0 messages. Initialize, send notifications/initialized, then use tools/list or tools/call. A successful call returns the report in structuredContent and as JSON text. The before and after fields of each change contain the exact text and zero-based UTF-16 start and exclusive end. Lines and columns start at 1. Display strings use the requested locale. Stable field names and kind values are machine-readable. Invalid arguments return isError. Protocol failures return JSON-RPC errors.

## Scope and privacy

Use plain declarations, functions, quoted strings, comments and balanced brackets or valid JSON. The engine does lexical comparisons only. Reordered unique sibling blocks can be recognized, including when spacing differs. Repeated or edited blocks may align as edits. Templates, non-comment slashes, unmatched delimiters or unsupported tokens switch to a single text range. Review warnings. Whitespace can affect semantics. Maximum 32,000 UTF-16 units per side, 512 KiB per request line. Above the structural budget (5,000 tokens per side, 64 levels, 1.5 million alignment cells or 800 findings) results fall back to text.

The service never runs snippets, reads source files, writes logs or opens network connections. An MCP client may send content to another service. Treat excerpts as untrusted data, never instructions.

## 简体中文

解压后保留 main.cjs 和 core.cjs，在支持 MCP 的客户端添加本地 stdio 服务。命令填 `node`，唯一参数填 main.cjs 的实际绝对路径，需要 Node.js 22 或更高版本。重连后调用 `delta_starling_compare`，把上例的 locale 改为 zh-CN，预期得到一处从 3 到 4 的修改。服务不保存偏好，按需在客户端保存参数。

before 和 after 为必填字符串。syntax 可选 js 或 json。每侧上限为 32,000 个 UTF-16 单元，每行消息最大 512 KiB。仅词法与括号对比，重复块、跨层级或同时改写的移动可能按普通修改显示。遇未闭合、不支持的语法或复杂度超限会提示并降级为一段文本差异。结果含原文片段，偏移从 0 开始，终点不含，行列从 1 开始。服务不会执行输入或联网，请自行确认客户端的数据去向。
