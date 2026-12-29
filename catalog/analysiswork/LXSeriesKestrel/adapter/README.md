# LXSeriesKestrel Adapter 0.1.1

Turn a table into static SVG on standard input and output with Node.js 20+. Keep `main.cjs` and `core.cjs` together. No packages, account, network service or installer are required.

In a local MCP client select stdio and set the command to `node`. Pass the absolute path to the extracted `main.cjs` as one argument. For Chinese add separate arguments `--lang` and `zh-CN`. The default is English. Use `node main.cjs --help` for command options. For single-shot use, pipe the JSON inside `arguments` to `node main.cjs --render` and end stdin. Capture stdout as SVG.

For MCP start `node main.cjs`. Use one UTF-8 JSON-RPC message per line. Wait for the response to initialization before continuing.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"probe","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"render_chart","arguments":{"x":"Month","data":[{"Month":"May","Sales":10,"Rate":2},{"Month":"Jun","Sales":20,"Rate":4}],"series":[{"field":"Sales","type":"bar","axis":"left","unit":"pcs"},{"field":"Rate","type":"line","axis":"right","unit":"%"}]}}}
```

In response 3, `result.content[0].text` holds the SVG with two columns and two line markers. Read protocol errors from `error` and chart errors from `result.isError`. Send corrected data to retry.

- Limit each input to 512 KiB and serialized rows to 520,000 bytes. Use 1–120 rows with 2–16 identical field names across rows, a distinct X field and 1–4 distinct numeric fields. Keep headers within 48 UTF-16 units, cells within 160, the optional title within 72, and axis units within 16.
- Set `type` to `bar` or `line` and `axis` to `left` or `right`. Each axis has one unit. Blank values or null leave gaps. Use zero or decimal magnitudes from 1e-9 through 1e12. Use `hidden: true` on a series to omit it or `legend: false` at the top level to omit the key. At least one series must remain visible. Label collisions may be resolved by a # row index.
- No file paths, external commands, automatic configuration, persistence or network calls. Clients control their own data retention and output limits. Review SVG labels before sharing.

## 简体中文

将解压后的文件放在一起，使用 Node.js 20 或更高版本。手动添加本机 stdio 服务，命令为 `node`，首个参数是 `main.cjs` 的绝对路径，后面可再加 `--lang` 和 `zh-CN` 两个参数。查看中文帮助用 `node main.cjs --lang zh-CN --help`。

按上例先初始化，收到响应再发送后续消息，每行一条。第 3 号响应内的 `result.content[0].text` 即 SVG，左轴 10、20 件，右轴 2%、4%。单次模式为 `node main.cjs --lang zh-CN --render`，从标准输入传入上例 `arguments` 对象并结束输入。程序不读数据文件、不联网、不自动修改客户端配置。每次最多 512 KiB，支持 1–120 行、2–16 列、1–4 个系列。请核对各轴单位及客户端的数据策略。
