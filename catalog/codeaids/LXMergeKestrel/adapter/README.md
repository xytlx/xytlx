# LXMergeKestrel adapter 0.1.0

Inspect marked conflict text and merge explicit decisions without repository access. MIT © 2026 xytlx.

## CLI and MCP

Use Node.js 20 or later. Extract **LXMergeKestrel-Adapter.zip** into an empty folder and keep all files together. Open a terminal there and run `node main.cjs --help`. In the source tree use `node adapter/main.cjs`. No packages, credentials or repository access are needed.

- **CLI** — `node main.cjs inspect` reads one marked UTF-8 file from standard input until EOF. It prints JSON with `version`, `sourceId` and `blocks`. `node main.cjs merge` accepts one JSON object on stdin with the original `text`, returned `version`, `sourceId` and `choices`. It emits raw merged text, with diagnostics on stderr and a nonzero exit on failure. Paths are never accepted as input.
- **MCP** — In a client supporting local stdio servers, add a server named `merge-kestrel`. Set the command to `node` and the first argument to the absolute path of the extracted `main.cjs`. Restart the connection and check that both tools appear. For clients with an `mcpServers` section, replace the placeholder below and escape backslashes in JSON. Remove this entry and close the process to disconnect.
- **Language** — append `--lang zh-CN` for Chinese help, descriptions and errors. English is the default. Identifiers, protocol fields and text stay unchanged. No settings are written.
- **Privacy** — the adapter processes only supplied text and writes no files. The client may relay input or output to a remote model or retain logs. Check its settings before sharing code.

```json
{
  "mcpServers": {
    "merge-kestrel": {
      "command": "node",
      "args": ["<absolute path to main.cjs>", "--lang", "en"]
    }
  }
}
```

### Verify the connection

Start `node main.cjs`. It waits silently. Send each line below as one JSON message, in order. In a configured client, call the two tools using the corresponding `arguments` objects after its normal handshake.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"merge_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n","version":1,"sourceId":"5cb4af68b0d5deba45b00434f536976dc957a555a27ab88047d922a6467f07b3","choices":[{"id":1,"choice":"theirs"}]}}}
```

Request 3 returns block 1 with `ours` equal to `"red\n"`, `base` equal to `null` and `theirs` equal to `"blue\n"`. The JSON inside `result.content[0].text` for request 4 is `{"text":"blue\n"}`. For a CLI check, pass only the last request's `arguments` object to `node main.cjs merge` on stdin. It emits blue followed by LF.

Use one choice per block. Choose `ours`, `theirs`, `ours-first`, `theirs-first` or `manual`. Only manual choices take a `text` field, for example `{"id":1,"choice":"manual","text":"violet"}`. Empty manual text deletes the block. The ordered options concatenate whole sections without deduplication. You can add the exact original `text` to a complete choices JSON from the browser. Reinspect after any change, even a BOM or newline. The SHA-256 digest checks source identity only.

The stdio protocol supports 2025-11-25, one UTF-8 JSON-RPC object per line up to 8 MiB. Clients offering a different version receive the supported version. Check for JSON-RPC errors or `isError: true` before using a result. A bad frame can be followed by a corrected request.

## Text rules and limits

- UTF-8 only. File input preserves the BOM, untouched segments and selected line endings. If the closing marker ends at EOF without a newline, the final terminator of a nonempty replacement is removed. Manual lines use the opening marker's line ending and gain a terminator if needed. Removing a block leaves adjacent text intact, including its existing line endings.
- Recognizes column-one merge, diff3 and zdiff3 markers of matching width 3–128. Labels follow whitespace. Use an unlabeled separator. Marker-like lines are reserved. Nested, unclosed or inconsistent blocks, NULs, invalid UTF-8, unresolved decisions and stale choices stop the operation.
- At most 524,288 UTF-16 units of source and the same total for manual edits, 30,000 source lines, 8,192 units per source line, 500 blocks and a maximum difference of 2,000 between each pair of opening and closing line numbers. No binary or repository-level resolution. Check the merged text before using it.

# 简体中文

## 接入助手或使用命令行

网页可以独立使用。只有希望助手调用或在终端处理时才需要 Node.js 20 及以上。解压 **LXMergeKestrel-Adapter.zip**，保留全部文件。在解压目录打开终端，运行 `node main.cjs --help --lang zh-CN`。在源码根目录则使用 `node adapter/main.cjs`。无需安装依赖。

1. 在支持本地 stdio 的 MCP 客户端添加服务器，名称可填 `merge-kestrel`，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。支持以下结构的客户端可参考示例，把占位符替换为实际路径，JSON 中反斜杠需转义。重连后确认出现两个工具。停用时删除该条配置并关闭对应进程。
2. 先用 `inspect_conflicts` 解析原文，再把相同的 `text`、返回的 `version`、`sourceId` 和逐块选择 `choices` 交给 `merge_conflicts`。编号从 1 开始。每块只能选一次，可用 `ours`、`theirs`、`ours-first`、`theirs-first` 或 `manual`。仅手改多带一个字段，如 `{"id":1,"choice":"manual","text":"violet"}`。空字符串移除整块。完整的网页选择文件只需补入相同的原文 `text` 即可调用。版本或原文有变化时请重新解析。
3. 终端也可单独运行 `node main.cjs inspect`，从标准输入读取完整的 UTF-8 冲突原文，输入结束后输出 JSON。运行 `node main.cjs merge` 时，标准输入只给最后一个请求中的 `arguments` 对象，输出为合并纯文本。失败时错误发往标准错误流且退出码非零。程序不接受文件路径参数。
4. 命令行和 MCP 默认英文，追加 `--lang zh-CN` 改变本次帮助、说明和报错，不改变协议字段、文件内容或网页偏好。适配器不联网、不落盘。助手客户端可能记录内容或发给远端模型，请自行核对配置，避免提交敏感代码。

```json
{
  "mcpServers": {
    "merge-kestrel": {
      "command": "node",
      "args": ["<absolute path to main.cjs>", "--lang", "zh-CN"]
    }
  }
}
```

在终端运行 `node main.cjs` 后会静默等待。逐行输入以下消息可复核握手、发现和调用。每行一个 UTF-8 JSON 对象，最多 8 MiB，支持 2025-11-25。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"merge_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n","version":1,"sourceId":"5cb4af68b0d5deba45b00434f536976dc957a555a27ab88047d922a6467f07b3","choices":[{"id":1,"choice":"theirs"}]}}}
```

第 3 个请求返回的第 1 块中，我方为 `"red\n"`，基线为 `null`，对方为 `"blue\n"`。第 4 个请求返回的 `result.content[0].text` 解析后为 `{"text":"blue\n"}`。同样的参数走 CLI 会直接输出 blue 和一个 LF。遇到 JSON-RPC 错误或 `isError: true`，修正后再调用。

## 适用范围

- 只处理 UTF-8 纯文本。文件读取保留 BOM、非冲突段和选中侧的行尾。若结束标记位于文件末尾且没有换行，则去掉非空替换内容最后一个换行。手改采用起始标记所在行的换行方式，必要时补行尾。删除整个块不会改动相邻段已有的换行。
- 支持行首的 merge、diff3、zdiff3 标记，同块宽度须一致且为 3–128。标签前留空白，分隔线不加标签。类似标记的行属于保留语法。嵌套、错位、未闭合、空字符或无效 UTF-8 会报错。工具不能判断代码语义，也不处理仓库级冲突或二进制文件。
- 原文与所有手改内容各限 524,288 个 UTF-16 单元。原文最多 30,000 行，每行 8,192 个单元，最多 500 块，每块结束与起始标记行号之差不超过 2,000。
