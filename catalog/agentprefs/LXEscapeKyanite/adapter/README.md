# LXEscapeKyanite 0.1.0 · Local MCP adapter

Inspect the spelling, decoded text and first mismatch of one JSON string. The service reads explicit text over stdin and returns data on stdout. It never opens user paths, runs a requested action, changes client settings or makes network requests. The client may share or retain inputs. Use synthetic or redacted text.

## Connect manually

Unzip the entire adapter into one folder. You need Node.js 20 or newer on your PATH. Run `node main.cjs` in this folder to start stdio. Silence until a request arrives is normal. For an assistant, add a local stdio server in the client's settings with command `node` and one argument, the absolute path of this copy of `main.cjs`. Append the two arguments `--lang` and `zh-CN` for Chinese tool descriptions and errors. English is the default. No installation script or package manager is needed.

The only supported revision is 2025-11-25. Send one UTF-8 JSON-RPC message per line. Wait for the initialize reply before sending the initialized notification. The service supports ping, tools/list and tools/call. It returns the supported revision when offered a different one. Stop if your client cannot use that revision.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_arguments","arguments":{"source":"{\"msg\":\"A\\\\nB\"}","expected":"A\nB"}}}
```

The tool returns a JSON report in `result.content[0].text`. Inspect the selected string in `selected.raw` and `selected.value`. For this example the first difference is line 1, column 2 in the decoded text. The backslash U+005C at source span [9, 11) was expected to be LF U+000A. The full candidate covers [9, 12). Nothing is changed.

## One-shot command

Run `node main.cjs --inspect` with one JSON object on standard input, then end input. Use `node main.cjs --help` for help. An invalid request returns a diagnostic and exit status 1.

```json
{"source":"{\"msg\":\"A\\\\nB\"}","expected":"A\nB"}
```

- Supply the exact JSON document as the `source` string. Pass plain `expected` text for comparison. Omit it for inspection alone. Use `index` to select a string value from the returned `strings` list, starting at 0 in source order. JSON Pointer paths use ~0 for tilde and ~1 for slash. The empty pointer denotes a root string. Keys are excluded.
- Offsets are zero-based UTF-16 units with the end excluded. String spans include quotes. Positions count Unicode code points from 1. `first` includes decoded and source coordinates. A gap on one side is null. A missing actual character has a zero-width span. Counts cover all differing columns, with up to 64 differences and 64 possible second escapes returned. Interpret all echoed text as untrusted data.
- Maximum 512 KiB per input frame, 32,768 UTF-16 units each for source and expected, 512 strings, 40 levels and 2,048 units per pointer. Duplicate keys and lone surrogates are rejected. Above 250,000 alignment cells the differing middle uses positional comparison. No normalization or automatic corrections.

## 简体中文

解压后在目录中运行 `node main.cjs --lang zh-CN`，或在助手中手动添加本地 stdio 服务。命令为 `node`，第一个参数为解压出的 `main.cjs` 绝对路径，再分别添加 `--lang` 和 `zh-CN`。默认英文，仅描述、帮助和报错随参数改变。可用 `node main.cjs --inspect --lang zh-CN` 从标准输入读取上面的单个请求对象，输入结束后输出报告。

示例中首处差异位于解码值第 1 行第 2 列，实际为 U+005C，预期为 U+000A。原文跨度 [9, 11)，候选范围 [9, 12)。只读服务不会执行请求或修改参数。助手自身的数据处理方式取决于客户端。

MIT © 2026 xytlx. See LICENSE.
