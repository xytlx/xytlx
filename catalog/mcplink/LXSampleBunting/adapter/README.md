# LXSampleBunting adapter 0.1.0

Test a single nested sampling call through a real stdio connection. Node.js 22+
is the only runtime. Keep all files together. No package installation, secrets,
ports, provider accounts or remote services are needed.

## Start with the offline mock

Open a terminal in this directory. Run one command at a time.

```sh
node mock-client.cjs
node mock-client.cjs --confirm --message "Check BL-042" --reply "Confirmed"
node mock-client.cjs --confirm --scenario mismatch
node mock-client.cjs --confirm --scenario cancelled --lang zh-CN
```

Without `--confirm` the mock asks for a simulation. With it, the mock launches
the service with sampling enabled and authorizes one exchange for exactly the
specified input. The mock checks the request parameters before answering.
It uses an echo when no reply is supplied. The server never contacts a model.

`--scenario` accepts `matched` (default), `refused`, `timeout`, `cancelled`,
`mismatch`, or `unsupported`. In live mock mode a mismatched response is
ignored, so that example ends in `timeout` with the ignored ID. The mock uses
350 ms for timeout and mismatch and 8000 ms for other live examples.
The mock prints a JSON report for every completed scenario, including expected
negative outcomes. Check `status`. Exit code 1 indicates a transport failure
and 2 indicates a usage error. Both entry points support `--help` and
`--lang en` or `--lang zh-CN`. The default is English. Keep the flag in
your host configuration to retain the language. Protocol field names stay fixed.

## Connect your own offline test host

1. Configure a stdio server with command `node` and an argument containing the
   absolute path to `main.cjs`. Pass each argument separately. Do not include
   shell quotes in the path field. Direct startup waits quietly for JSON-RPC.
2. Negotiate MCP `2025-11-25`, send `notifications/initialized`, list tools
   and call `lxsb_roundtrip`. The safe starting arguments are below.
3. To test live sampling, first arrange human review of each prompt and result
   in the offline client. Restart with `--allow-sampling` as an additional
   argument. The client must declare `"capabilities":{"sampling":{}}` at
   initialization. After reviewing the exact request, supply `"mode":"live"`
   and `"confirm":true` for this call. Omit `scenario` and `reply`.
   Confirmation flags express intent. The server cannot verify that a human
   clicked an approval control in an external client.
4. While the tool call is pending, the host must read and answer the nested
   `sampling/createMessage` request using its **own** ID. Return one text
   block with model and role, or decline with a JSON-RPC error (code -1).
   The tool result refers to the outer call ID. Read `structuredContent` or
   parse the first text block as JSON. Check `isError` and `status`.

Example tool arguments for simulation

```json
{
  "messages": [{"role":"user","content":{"type":"text","text":"Check sample B-42"}}],
  "maxTokens": 256,
  "timeoutMs": 5000
}
```

The service supports 1–8 messages with user or assistant roles, each with
1–4096 UTF-16 units of nonblank text. The optional simulated reply has the
same length bounds. Max tokens is 1–4096 and timeout is 100–30000 ms.
Defaults are shown above. A live text reply may contain at most 16384 UTF-16
units. Input uses one UTF-8 JSON object per line, up to 256 KiB before LF.
Use safe integer IDs or strings up to 128 units. At most eight nested requests
may be pending. Unknown and late replies are ignored. The trace contains
selected fields. Client error details and unrelated metadata are omitted.

The service sends `notifications/cancelled` for the nested ID on timeout. To
cancel from the host, send that notification with the **outer tool call ID**.
The service propagates it to the nested request and suppresses the outer
response. Close stdin to end the session. Restart without the launch flag to
disable live requests. If status is `locked`, `consent`, or `unsupported`,
check the three gates above or use simulation. Check ID type and value on a
timeout. A malformed result gives `invalidReply`.

## Privacy and limitations

The built-in mock only spawns the local service. The service has no file
storage or network calls. Shell history, stdout and external clients may keep
messages. Use synthetic inputs. Third-party hosts control their own inference,
storage and charges. Use a trusted offline host. Only the specified text subset
is covered. No tools within sampling, multimodal content or subscription
integration. Independent implementation, MIT license in this directory.

## 简体中文

在解压目录打开终端，先运行 `node mock-client.cjs --lang zh-CN` 模拟。
执行 `node mock-client.cjs --confirm --lang zh-CN --message "样本 B-42" --reply "已核对"`
会明确批准一次本机往返。查看输出中的请求、回复和 ID。使用
`--scenario refused`、`timeout`、`cancelled`、`mismatch` 或 `unsupported`
复现拒绝、超时、取消、错配或缺少能力。真实错配会等待至超时。

自有离线客户端将 `node` 设为命令，参数依次填写 `main.cjs` 的绝对路径、
`--lang`、`zh-CN`。默认只能模拟。真实采样还要在启动参数增加
`--allow-sampling`，初始化声明 `sampling` 对象，逐次审批后在上面的示例参数中增加
`"mode":"live"` 和 `"confirm":true`。调用工具 `lxsb_roundtrip`。
客户端须用嵌套请求 ID 回复，取消则指定外层工具调用 ID。仅用可信、能人工审批的离线客户端。
终端历史和导出可能保留原文，请用虚构数据。
