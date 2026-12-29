# LXOrbitSaxifrage 0.1.0 · stdio

Use a local edge table to compute balances and produce an editable SVG and CSV in a single tool call.

1. Extract all four files from the adapter archive into one folder. Keep main.cjs and core.cjs together.
2. Check `node --version` in a terminal. Use Node.js 22 or newer. No package installation is needed.
3. In your MCP client, add a local **stdio** server. Set the executable to `node` and give the full path of `main.cjs` as its only argument. If the client cannot find Node, use the absolute path of the Node executable. Do not put extra quote characters into an argument field.
4. Connect, list tools, and select `orbit_saxifrage_flow`. Try the arguments below. The example paths in this guide are placeholders.

```json
{"text":"source,target,value\nA,B,2\nA,B,3\nB,A,1\nB,B,4","language":"en"}
```

The total is 10. B receives 9 and sends 5. Its net is +4. The response contains edges, nodes, total, totalExact, svg and csv as structuredContent and a JSON text copy. Save the decoded svg or csv string as UTF-8. No files are written by the server. For exact totals, use totalExact and each node’s exact array in input, output, net order.

An alternative input is `{"edges":[{"source":"甲","target":"乙","value":2.5}],"language":"zh-CN"}`. Supply either text or edges. CSV and TSV take three fields in source, target, value order with an optional header. Double quotes escape delimiters. Names must fit one line, up to 48 code points. Use 1–200 rows, at most 32 nodes and positive decimal amounts through 1 billion with at most six decimal places. Text is limited to 65,536 UTF-16 code units. Maximum request size is 256 KiB per UTF-8 line.

Optional fields include language (en or zh-CN), node (exact incident node), minimum (inclusive, default 0), mode (all, loop, repeat or feedback) and rotation (integer degrees from −360 to 360). Repeat means identical directed endpoints. Feedback means non-self edges in directed cycles. Classification precedes filtering. Totals cover the filtered rows. A loop adds its value to both input and output. Formula-like CSV labels receive a leading apostrophe. Long chart labels can be shortened. Use the data fields to identify small links.

## Terminal smoke test

Run `node main.cjs` in the extracted directory. A quiet terminal is normal. Paste these lines in order, pressing Enter after each. Standard output contains only newline-delimited JSON-RPC messages. The notification gets no response. Stop with Ctrl+C.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"orbit_saxifrage_flow","arguments":{"text":"A,B,7\nB,A,2"}}}
```

The server implements [MCP tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) over [stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Invalid calls yield JSON-RPC errors or isError with a correction. It does not fetch URLs, accept file paths as input sources, open a port or log requests. Your client controls where inputs and outputs go. Use small filters if the client truncates responses. Licensed under MIT.

## 简体中文

完整解压后，在支持 MCP 的客户端新建本地 stdio 服务。程序填 `node`，唯一参数填解压后的 main.cjs 绝对路径。使用 Node.js 22 或更新版本。连接后调用 `orbit_saxifrage_flow`，在参数中传入 `{"text":"甲,乙,8\n乙,甲,3","language":"zh-CN"}`。净流量为流入减流出，乙的结果为 +5。返回的 svg 和 csv 字符串可另存为 UTF-8 文件。服务不主动联网或写文件，客户端可能向外发送数据。
