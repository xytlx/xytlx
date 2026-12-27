# LXRefLilac 0.1.0 · MCP stdio

Extract the complete archive. Use Node.js 20+ and no package installation. Register a local stdio server manually with command `node` and the absolute path to `main.cjs` as its first argument. Add `--lang` and `zh-CN` for Simplified Chinese prompts. Run `node main.cjs --help` for usage. Keep `core.cjs` beside the entry point.

```sh
node main.cjs
node main.cjs --lang zh-CN
node main.cjs --help
```

Each UTF-8 JSON-RPC 2.0 message occupies one line, up to 4 MiB before LF. Wait for the initialization result and check version 2025-11-25 before sending the initialized notification. This server also accepts `ping`.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"resolve_includes","arguments":{"entry":"main.md","files":{"main.md":"# Guide\n!include \"base.md\"\nEnd","base.md":"Review changes."},"policy":"once"}}}
```

The third reply contains Markdown `"# Guide\nReview changes.\nEnd"` and a line map in `result.structuredContent`. Text content contains Markdown then the JSON map. Source line 1 in base.md becomes output line 2. Directives occupy a whole line with at most three initial spaces and a double-quoted path. Backtick and tilde fences protect examples. Paths are virtual, case-sensitive and relative to the containing file. Use canonical keys with .md, .markdown or .txt extensions. No URLs, absolute names or escapes above the bundle root.

`once` skips repeats, `repeat` keeps each occurrence, `error` rejects repeats. Cycles always fail. Line ranges are inclusive and 1-based. `via` identifies the include edge, with 0 for the entry. Invalid calls return protocol errors. Merge errors return `isError` with an error code, target and trace. Correct the input and call again.

Supply at most 80 files, 128 KiB each and 512 KiB total. Limit the output to 512 KiB, each file and output to 10,000 lines, active depth to 32 and visited includes to 2,048. End the process by closing stdin. The service does not scan, read or write user files, connect to a network or execute the supplied text. Check your client's data handling before sending private content. Independent software under the included MIT License.

## 简体中文

请把整个压缩包解压到同一目录。需 Node.js 20 或以上版本。在客户端手动设置本机 stdio 服务，命令填 `node`，依次传入 `main.cjs` 绝对路径、`--lang`、`zh-CN`。后两个参数仅切换工具说明和提示。默认英文。运行 `node main.cjs --lang zh-CN --help` 可看中文帮助。

上方示例按行发送，第一条初始化结果返回后再发送后续消息。工具 `resolve_includes` 只接受显式给定的文件映射、入口文件和可选重复策略。示例的合成第 2 行为 `Review changes.`，来自 `base.md` 第 1 行。自有指令 `!include "base.md"` 需独占一行。只允许包内相对路径。`once` 只展开一次，`repeat` 每次展开，`error` 遇重复报错。循环、断链或超限会停止合成。

单条输入最多 4 MiB。最多 80 个文件，单个 128 KiB，总计及合成结果分别不超过 512 KiB。单文件和输出各限 10,000 行，最多 32 层、2,048 次引用。服务不读取本机路径、不写入资料、不联网、不执行原文。客户端的数据处理另受其设置影响。关闭标准输入即可结束服务。
