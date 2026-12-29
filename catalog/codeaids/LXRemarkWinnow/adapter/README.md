# LXRemarkWinnow 0.1.1 · MCP stdio

Extract all files together. In the extracted folder, use Node.js 20 or newer. No install step.

- Run `node main.cjs --demo` for a local example or `node main.cjs --help` for usage.
- In your client's local stdio server settings choose command `node`, with the absolute path to the extracted `main.cjs` as one argument. Launching `node main.cjs` manually waits for newline-delimited protocol messages. Stop the process to end the session.
- Default English. Add separate arguments `--lang` and `zh-CN` for Simplified Chinese help and tool descriptions. Protocol names, data and signal keys stay stable. No preference file is written.
- Supply JavaScript text only. Review each suggestion, then pass approved line numbers and exact original lines, including indentation but excluding the line ending. The response includes a copy. No files are accessed by the tools. Check what your MCP client shares before using private code.

## 简体中文

解压全部文件，使用 Node.js 20 或更高版本，无需安装依赖。运行 `node main.cjs --demo` 查看示例，运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。手动添加本机 stdio 服务，命令填 `node`，第一个参数为解压后 `main.cjs` 的绝对路径。可另加两个参数 `--lang` 和 `zh-CN`。默认英文，语言由启动参数控制。协议键名和数据不翻译。服务等待协议输入，关闭进程即可停止。

先将完整 JavaScript 文本交给 review_comments。逐条确认后，用 trim_comments 送回同一份源码与要移除的行号、原文。原文含缩进，不含换行符。仅返回副本，工具不读写用户文件。请另行确认所用客户端的数据传输范围。

## Example / 示例

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_comments","arguments":{"language":"javascript","source":"// Load items\nloadItems();"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"trim_comments","arguments":{"language":"javascript","source":"// Load items\nloadItems();","selections":[{"line":1,"original":"// Load items"}]}}}
```

Read the JSON string in `result.content[0].text`. Request 3 suggests line 1 with `echo`. Request 4 returns `{"source":"loadItems();","removed":[1]}`. Send each message on its own line and wait for initialization before proceeding.

每条消息独占一行，初始化成功后再继续。第 3 个请求提示第 1 行复述了标识符，第 4 个请求返回移除第 1 行后的副本。解析 `result.content[0].text` 中的 JSON 字符串即可。

Limits / 限制 — 4 MiB per message, 200,000 UTF-16 units per input, 5,000 lines, 4,096 units per line. Ambiguous lexical contexts and unknown languages are read-only. 词法边界存疑或语言未知时只读。请保留原件，核对项目自定义指令。
