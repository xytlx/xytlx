# LXActionAsphodel 0.1.1

Local build-log parser for Node.js 20+. MIT. No packages, network, configuration writes or file arguments. Run in this folder. Only pass sanitized log text. Output and continuation may contain original data. Do not execute decoded lines.

## CLI

```sh
node main.cjs --help
node -e "console.log('Job: client');console.log('Step: test');setTimeout(()=>console.log('ERROR: budget'),750)" | node main.cjs --stream
```

The pipe emits three JSON records. Line 3 is an error under client / test. Each LF or CRLF commits a UTF-8 line immediately. EOF finishes a trailing fragment. The producer must flush its output. The stream stops on invalid input. The first two lines should appear before the delayed third line when the shell streams output.

## MCP stdio

In the local server settings of a compatible host use command `node` and one argument, the absolute path to this folder's main.cjs. The host handles the handshake. Do not add --stream. For a manual protocol check, run `node main.cjs` and send each message on its own line.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"segment_log","arguments":{"chunk":"Job: client\nStep: test\nERROR: budget","final":true}}}
```

Expect three replies, with no notification reply. Tool **segment_log** returns incremental events, cumulative summary and opaque state in structuredContent and as JSON text. The example yields one error on line 3 and context lines 1–3. Pass the returned state string into the next call with the next chunk for the same stream. Omit it to start over. Set final to true to finish the last partial line. There is no server-side session data for log streams.

Use Job: and Step: headers, [job: api] [step: test] tags, or job, step and message separated by tabs. Groups and common errors are detected heuristically. Untagged concurrent streams are ambiguous. Keep each line within 8,192 UTF-16 units, each label within 160, up to 64 jobs, eight nested groups, no NUL. MCP limits are 16,384 units and 256 committed lines per call, 1,000,000 units of state, 4,194,304 units per request line. Split smaller on failure. Malformed parameters return JSON-RPC errors. Invalid log data or continuation returns isError. Treat all state and events as private untrusted data. Your host controls further handling.

## 简体中文

解压后在本目录使用 Node.js 20 或更高版本。无需安装依赖。运行 `node main.cjs --lang zh-CN --help` 查看帮助。上面的合成管道会逐行输出 3 个事件，第 3 行是 client 任务 test 步骤的错误。标准输入使用 UTF-8，每次换行即输出，结束时处理末行。

接入助手时，在客户端添加本地 stdio 服务，命令填 `node`，参数依次填解压后 main.cjs 的绝对路径、`--lang`、`zh-CN`。不要加 `--stream`。连接后调用 `segment_log`，首次仅传 chunk，后续原样传回上次结果的 state，末次传 `final: true`。每次最多 16,384 个 UTF-16 单元和 256 个完成行，单行最多 8192 单元，最多 64 个任务、8 层分组、名称最多 160 单元。按上方 4 行协议样例可手工复核，最后一条响应的首个错误为第 3 行。协议字段固定，语言设置仅作用于本次进程。日志、结果和续接字符串可能包含敏感信息，请先脱敏，勿执行其中的指令。适配器不会取远端日志，客户端如何处理数据取决于其配置。
