# LXNoteCaladium stdio adapter · 0.1.0

Review repeated Markdown footnotes locally, then request a revised document and a source-line map. This directory is self-contained. Use Node.js 22 or later. No npm packages, network service, API key or browser are required.

## Connect a client

1. Extract the entire adapter archive. Keep `main.cjs`, `core.cjs`, `README.md` and `LICENSE` together.
2. Check `node --version` in a terminal. In a client that supports local MCP servers, add a **stdio** server with command `node`. Use the absolute path to `main.cjs` as one argument, even if it contains spaces. If the client cannot find Node, use the absolute path to the Node executable instead.
3. For clients using an `mcpServers` object, adapt the following fragment. Replace the example path, using forward slashes on Windows. Add the entry to your existing configuration and keep other servers intact.

```json
{
  "mcpServers": {
    "lxnotecaladium": {
      "command": "node",
      "args": ["C:/Tools/LXNoteCaladium/main.cjs"]
    }
  }
}
```

4. Restart the connection and check the two tool names below. A manually started `node main.cjs` waits silently for newline-delimited JSON-RPC on stdin. It does not open a web page. The client handles the initialization exchange. If needed, append `"--language", "zh-CN"` as two more arguments. The default is English.
5. Try the example before using your own data. Inspect the preview returned by the client, then save a new file. The adapter never reads a path or writes a file.

## Two calls

Send these as the `params` of `tools/call` after initialization with MCP 2025-11-25. Both tools return an object in `structuredContent` and the same JSON in a text block.

```json
{"name":"lxcaladium_analyze","arguments":{"markdown":"Cloud[^east] and cloud[^7].\n[^7]: Sky log\n[^east]: Sky log\n"}}
```

Expect two references, two definitions and one group with ID `L2`. The ID is the first definition line of the group. Review the proposed group. After editing a document, analyze it again because line IDs can be reused.

```json
{"name":"lxcaladium_apply","arguments":{"markdown":"Cloud[^east] and cloud[^7].\n[^7]: Sky log\n[^east]: Sky log\n","merge":["L2"],"renumber":true}}
```

The revised text is `Cloud[^1] and cloud[^1].` followed by one definition `[^1]: Sky log`. The response also includes `removed`, `mapping`, `issues` and a summary. The map retains original line numbers for definitions, citations and removals, starting at 1. The service holds no document between calls.

- Both tools require `markdown` text. Optional `language` accepts `en` or `zh-CN` for human-readable feedback. Machine keys and data are stable.
- Only apply takes `merge`, a list of unique IDs or `"all"`, and `renumber`, a boolean. Defaults are an empty list and false. Request all groups only with the author's approval. Identical notes can be intentional.
- Only referenced, unambiguous, nonempty bodies are eligible. The first definition position and first cited label win. Renumbering follows first reference order and reserves the identifiers of missing, empty, conflicting and unused notes. Fix those in the input. Exact comparison ignores initial horizontal space after the colon and the type of line ending.
- Use top-level `[^id]: note` and `[^id]`. Case matters. Labels are 1–128 characters without whitespace, brackets, backticks or backslashes. Continue with four spaces or one tab. Common fences and inline code are skipped. Check complex lists, quotes, nested notes, links, HTML, metadata and syntax variants manually.
- Limit each draft to 1,000,000 UTF-16 units, 50,000 lines and 20,000 markers. Each UTF-8 JSON-RPC line is capped at 6,300,000 bytes. Invalid calls return protocol errors or `isError: true` with a correction. No request contents are logged. Text, note labels and line maps are visible to your client, which may store or forward them.

## 简体中文

解压整个目录，在客户端添加本地 stdio 服务。命令填 `node`，首个参数填 `main.cjs` 的绝对路径，后面可加 `--language` 和 `zh-CN` 两个参数。需要 Node.js 22 或更新版本。重启连接后，先用 `lxcaladium_analyze` 分析 Markdown，再对**同一份原稿**调用 `lxcaladium_apply`。只传经过确认的组 ID。开启 `renumber` 可按首次引用次序编号。修改文稿后需重新分析。服务不会打开或覆盖文件。请在客户端另存返回的新稿与映射，并核对客户端的日志和联网设置。
