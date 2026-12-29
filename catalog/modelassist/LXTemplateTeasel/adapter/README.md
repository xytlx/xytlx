# LXTemplateTeasel · stdio adapter 0.1.0

Check one template from an MCP client without loading a model, evaluating the template or reading files on the client's behalf. The included files work independently of the desktop page.

## Connect

1. Use Node.js 22 or later. Check `node --version` in a terminal. Extract the adapter ZIP into a folder you control. Keep `main.cjs`, `core.cjs`, `messages.json`, the guide and the license together.
2. In a client supporting local MCP stdio servers, choose **Add server**, select **stdio**, use `node` as the command, and pass the full path of `main.cjs` as one argument. Use the full path to your Node executable if the client cannot find it. For clients using `mcpServers`, merge the entry below into the existing settings. Replace the example file path with yours. Do not overwrite unrelated entries.

```json
{
  "mcpServers": {
    "template-teasel": {
      "command": "node",
      "args": ["C:/Tools/TemplateTeasel/main.cjs", "--language", "en"]
    }
  }
}
```

3. Reconnect, then look for **lxtt_check**. Launching `node main.cjs` directly waits for newline-delimited MCP messages, with no startup banner. There is no port to visit. Stop the server by disconnecting the client.
4. Send the following object as the arguments of `lxtt_check`. Use template **text**. The adapter never resolves a filename or URL.

```json
{
  "template": "{% if turns is sequence %}{{ label(turns|safe) }}{% endif %}",
  "runtime": {"tests": [], "filters": ["safe"]},
  "compare": {"tests": ["sequence"], "filters": [], "macros": ["label"]},
  "language": "en"
}
```

Runtime A lacks `sequence` and does not declare callable support. Runtime B lacks `safe`. The static requirements are `{"filters":["safe"],"tests":["sequence"],"macros":["label"]}`.

## Contract

- JSON-RPC 2.0, MCP 2025-11-25, UTF-8, one message per line. Send `initialize`, `notifications/initialized`, `tools/list` and `tools/call` in order. `ping` is supported. No network transport, tokens, environment configuration or external dependencies.
- Required arguments are `template` and `runtime`. Optional `compare` enables B. Optional `language` selects `en` or `zh-CN` for the call. Set launch arguments `--language zh-CN` for Chinese descriptions and default responses. No language setting is saved by the server.
- Each profile can contain only `filters`, `tests` and `macros` arrays. Use exact, unique identifiers or dotted names. `macros` includes functions and method-like calls. An omitted category means unknown support. A provided array is exhaustive, so `[]` means none are supported.
- `structuredContent` contains `references` in source order, per-profile `summary` counts, `diagnostics` and `requirements`. A JSON text copy follows the localized summary. Positions are one-based lines and UTF-16 columns, with zero-based UTF-16 `offset` and source `length`. States are `local`, `supported`, `missing` and `unknown`. Profile keys are `a` and optionally `b`. Missing support is a valid finding. Malformed arguments return `isError: true`. Invalid requests, unrecognized methods and unknown tools produce JSON-RPC errors.
- Maximum 1 MiB per line, 100,000 UTF-16 units of template, 2,000 references, 100 warnings, 512 names per category and 128 UTF-16 units per name. Oversize input is rejected. Correct it and retry.
- The scanner skips comments, raw sections and ordinary quoted content. It recognizes common literal filter and test selectors. Local macros are matched by name across the document. Scopes, imports, reachability, dynamic calls, signatures and custom delimiters are unresolved. `?` denotes a dynamic name. Requirements exclude dynamic names and local macros. Review diagnostics and verify changes in your own runtime.

The server keeps no user files or logs. Names in its output may be sensitive. Your client controls where requests and responses are sent and stored. Use only material you have permission to inspect.

## 简体中文

解压后保留所有文件。使用 Node.js 22 或更高版本，在客户端添加 stdio 服务，命令填写 `node`，首个参数填写实际的 `main.cjs` 绝对路径。将上例参数中的 `en` 换为 `zh-CN` 可默认使用中文。重新连接后调用 `lxtt_check`，按示例提交模板原文和 `runtime`，用 `compare` 添加环境 B。遗漏类别表示未知，空数组表示明确全不支持。`requirements` 为去重的静态需求。对 `?` 和诊断项请人工复查。服务不执行模板、不记录输入、不联网，客户端的数据策略需另行检查。
