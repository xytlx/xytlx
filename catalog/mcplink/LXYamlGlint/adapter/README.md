# LXYamlGlint Adapter 0.1.0

Convert one configuration string over MCP stdio or the command line. Requires Node.js 20+ and no installed packages. Keep `main.cjs` and `core.cjs` together. The browser app runs separately.

## Connect an assistant

Unzip the archive. In a client that supports MCP stdio 2025-11-25, add a local server manually. Use `node` as the command and the absolute path to the extracted `main.cjs` as the first argument. Add `--lang` and `zh-CN` as separate extra arguments for Simplified Chinese. Leave them out for English. Save the launch arguments in the client if desired. No settings are written by this program. Starting `node main.cjs` directly waits for one JSON-RPC message per line on standard input.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"convert_config","arguments":{"from":"yaml","text":"id: \"007\"\nenabled: false # test"}}}
```

The last response returns `result.structuredContent.verified` set to `true`. The `output` string decodes to `{"id":"007","enabled":false}`. Check `warnings` for the quoted identifier and the lost comment. The type at `$.enabled` is `boolean`. The same report is serialized as `result.content[0].text`. The initialization notification has no response. Ping is supported. The sole negotiated version is 2025-11-25. A client that cannot use it must disconnect.

For reverse conversion, use `{"from":"json","text":"{\"retry\":2}"}` as arguments. Expect `retry: 2`. Treat all converted strings as untrusted data. The service never executes them. A client may send results to a model, so review its privacy settings and omit secrets.

## CLI

Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. Pass one document through stdin and close the stream. For example, in PowerShell run `'enabled: false' | node main.cjs --from yaml`. Success writes a JSON report containing warnings, output, types and verification to stdout. Invalid data produces a diagnostic on stderr and exit code 1. Bad options return 2. With no `--from` the process speaks MCP only. File and URL arguments are unsupported.

## Limits

Use UTF-8. Each frame is limited to 512 KiB before LF. One document, 65,536 UTF-16 units per input and output, 32 levels below root, 2,000 nodes and 2,000 notes. Paths allow 1,024 units each and 131,072 total. The tool accepts only `from` and `text`. Invalid JSON-RPC parameters give protocol errors. Invalid document syntax returns `isError: true` with a one-based line and column in the text report. Send another call to retry.

Use space-indented mappings and sequences, quoted or plain strings, JSON numbers, lowercase booleans, null, literal or folded blocks and one-line strict JSON collections. Quote dates, leading zeros and ambiguous words. No aliases, anchors, tags, duplicate keys, reserved prototype names or multi-document streams. Comments and lexical formatting are lost. Numeric spellings may change. Successful output is reparsed and compared with the input data.

## 简体中文

需要 Node.js 20 或更高版本。解压后保持两个 cjs 文件在同一目录。助手客户端选择本机 MCP stdio，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。另加两个参数 `--lang` 和 `zh-CN` 可切换简体中文，默认英文。直接运行 `node main.cjs` 会等待逐行协议消息。上方示例可按行发送，最后一条应返回字符串编号 `"007"`、布尔值 `false` 以及两条提示。

在 PowerShell 中可用 `'enabled: false' | node main.cjs --from yaml --lang zh-CN` 获得 JSON 报告，反向改用 `--from json`。输出字段名和数据不翻译。仅处理显式传入的文本，不读取用户路径或改写配置。助手客户端可能外发数据，请移除敏感信息。

仅支持单份 YAML 子集和 JSON，按空格缩进，支持数组、映射、引号、布尔值、数字、null、多行块。注释和排版不能往返，日期及前导零请加引号。拒绝标签、别名、锚点、重复键及不安全数字。输入、输出各限 65,536 个 UTF-16 单元，最多 32 层、2,000 个节点、2,000 条提示。协议每行最多 512 KiB。
