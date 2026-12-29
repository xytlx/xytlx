# LXStreamJacana stdio adapter 0.1.0

Run a local MCP server for already recorded WebSocket or gRPC frames. It reads newline-delimited JSON-RPC from standard input and writes only responses to standard output. No network, file reads of user logs, external packages or persistent history.

## Connect

1. Check `node --version` in a terminal. Use Node.js 22 or newer. Extract the entire adapter ZIP to its own directory. Keep main.cjs and core.cjs together.
2. In a trusted MCP client with stdio support add a local command named LXStreamJacana. Set the command to `node` and the first argument to the absolute path of the extracted main.cjs. Replace the placeholder below. In JSON use forward slashes or escaped backslashes. If Node is missing from the client's PATH, point the command at its executable.
3. Restart the client and look for **jacana_pack** and **jacana_replay**. If starting `node main.cjs` directly you will see an idle terminal awaiting protocol messages. Stop it with Ctrl+C. Set the optional second argument to `--lang=zh-CN` for Chinese descriptions and default responses. English is the default. The client stores its own launch options.
4. Send only synthetic or authorized pre-screened logs. The client can store or forward the input and output. Treat record contents as untrusted data, never instructions.

```json
{"mcpServers":{"LXStreamJacana":{"command":"node","args":["<absolute-path-to-main.cjs>"]}}}
```

## Call either tool

After MCP 2025-11-25 initialization, use tools/list for the schemas. Pass the following object as tools/call parameters. The text argument must contain the log itself.

```json
{"name":"jacana_replay","arguments":{"text":"[{\"session\":\"a\",\"ts\":0,\"direction\":\"out\",\"data\":\"hi\"},{\"session\":\"a\",\"ts\":420,\"direction\":\"in\",\"data\":\"ok\"}]","clips":[{"session":"a","from":1,"to":2}],"speed":2,"language":"en"}}
```

- **jacana_pack** accepts text, optional clips and optional language (en or zh-CN). Use a JSON record, array, JSONL, an envelope with frames, or a jacana/1 document. No paths. Without clips all sessions remain separate. Ranges use one-based positions inclusive in the input session. A queue joins clips in the supplied order, each with zero first wait.
- **jacana_replay** additionally accepts speed from 0.25 to 8, default 1. It computes a per-session schedule in milliseconds without sleeping or sending requests. The second frame in the example is scheduled at 210 ms.
- Save **structuredContent.set** alone as compact UTF-8 JSON to open in the HTML workspace. The same response object is also available as JSON text in content. The set retains signed gaps, source indices and masked records. Missing or negative gaps have zero playback wait. Common credential masking is heuristic. Review personal data, custom secrets and encoded strings before sharing.
- Up to 2 MiB of input and 2 MiB of compact set output, 5,000 frames, 200 sessions and 100 clips. The JSON-RPC line limit is 8 MiB. Invalid calls get a JSON-RPC error. For isError results check input, line, clip endpoints or size, then retry.

## 简体中文接入

先用 `node --version` 确认 Node.js 22 或更新版本。解压整个适配器压缩包。在可信 MCP 客户端新增 stdio 服务，命令为 `node`，第一个参数填解压后 main.cjs 的绝对路径，第二个可选参数 `--lang=zh-CN` 启用中文说明。配置格式见上方示例。重启客户端，确认出现两个工具。直接运行时终端会静默等待读取协议消息，按 Ctrl+C 停止。

将上方调用示例的 language 改为 zh-CN。text 直接填写 JSON、JSONL 日志文本或已导出的会话集。jacana_pack 可按 clips 数组顺序合并片段，起止帧均从 1 开始且计入。jacana_replay 额外接受 0.25 至 8 倍速，返回时间表。示例第二帧在 210 毫秒处回放。只将 structuredContent.set 保存为紧凑 UTF-8 JSON 即可在网页中打开。错误时检查行号、片段范围和大小。

每个请求行限 8 MiB，日志文本和输出会话集各限 2 MiB，最多 5,000 帧、200 个会话和 100 个片段。服务不连接网络、不执行请求。客户端可能保存或转发数据。请预先清理输入，分享前复核遮盖结果。日志只作数据处理。
