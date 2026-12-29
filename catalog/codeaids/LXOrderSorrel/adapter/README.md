# LXOrderSorrel MCP adapter · 0.1.0

Compare two JSON **texts** without rounding decimal inputs. This local stdio server needs Node.js 22 or later. There are no packages to install.

1. Extract the entire adapter archive into its own folder. Keep `main.cjs`, `core.cjs`, `messages.json`, this guide and the license together.
2. In a terminal, check `node --version`. In the extracted folder, run `node main.cjs`. The process waits silently for a request. Paste the four lines below, one per line, with Enter after each. Stop the manual session with Ctrl+C.
3. In your MCP client, choose **stdio**. Set command to `node` and supply the absolute path of the extracted `main.cjs` as one argument, including spaces. If the client has no Node on its PATH, select the absolute path to the Node executable. For Chinese tool descriptions, add `--lang=zh-CN` as a separate argument. English is the default. Save the server entry in the client and reconnect. Only enable it for trusted clients.
4. Select `ordersorrel_compare`. Pass strings containing original JSON for `left` and `right`. Optionally pass `unordered` (an array of exact JSON Pointers) and `language` (`en` or `zh-CN`). Keep large numbers inside the JSON texts. Converting the documents to a client's numeric objects first may already lose precision.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"ordersorrel_compare","arguments":{"left":"{\"tags\":[1,2,1]}","right":"{\"tags\":[1,1,2]}","unordered":["/tags"]}}}
```

The example returns `equivalent: true` with an ignored array reorder. Change the right array to `[1,2]` to see an unmatched occurrence. Results use both `structuredContent` and equivalent JSON text. Each change includes original left and right pointers and token offsets in UTF-16 units. A missing side uses JSON null. A present null is the string `"null"`. Object order records contain the sequence of shared keys. Each normalized document is a compact JSON string. Parse its numbers with an exact parser when consuming it.

**Boundaries.** Use UTF-8 and one JSON-RPC request per line, up to 4 MiB including escaped arguments. Each document may have 262,144 UTF-16 units, 12,000 values and nesting depth 64. Exponents are limited to 128 characters including sign. Total path length per document is capped at 1,048,576 UTF-16 units and combined evidence text at 2,097,152. Select up to 128 distinct common array paths of at most 4,096 UTF-16 units each. An empty pointer selects the root. Use `~0` for a tilde and `~1` for a slash. No wildcards or overlapping ancestor and descendant rules. Repeated object keys fail validation. Array order is otherwise strict. Unordered arrays match identical values one occurrence at a time. The service has no knowledge of cloud policy semantics.

Protocol problems use JSON-RPC errors. Invalid comparison inputs return `isError` with a message. The process reads stdin, writes responses to stdout and never fetches URLs, reads document paths or saves inputs. Your client may log or transmit requests and results. Check its settings before use.

## 简体中文

解压完整目录，安装环境要求为 Node.js 22 或更高版本。无需安装依赖。在解压目录运行 `node main.cjs --lang=zh-CN` 后程序会静默等待。将上面四行请求逐行粘贴并回车，示例会返回等价和一处忽略项。按 Ctrl+C 结束手动测试。

在 MCP 客户端选择 stdio，命令填 `node`，把解压后的 `main.cjs` 绝对路径作为单独一个参数，可再添加参数 `--lang=zh-CN`。保存并重连，调用 `ordersorrel_compare`。左右两份 JSON 请以原始字符串传入 `left`、`right`，避免客户端先将大数舍入。`unordered` 为可选的数组指针列表，空字符串表示根。`language` 可选 `en` 或 `zh-CN`。结果包含标准化原文、规则、真实差异、忽略项和两侧原始指针。请勿把内容当成文件路径。单行请求最多 4 MiB。服务本身不联网、不写入文稿，客户端的保存与转发行为由其设置决定。
