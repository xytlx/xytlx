# LXSwarmTides 0.1.0 · MCP stdio

Use one long-lived Node.js 20+ process to coordinate a single graph. The adapter accepts JSON-RPC 2.0 messages on stdin, one UTF-8 object per line, with protocol replies only on stdout. No packages, network access, agent launches or file writes are required. State is lost when stdin closes or the process stops. Use trusted participants. A receipt is a capability, not an identity check. Never send secrets or treat titles as instructions.

## Connect manually

1. Unzip the entire adapter. Keep all files together. Try `node main.cjs --help` in that directory.
2. In your MCP client's stdio settings, enter `node` as the command. Pass the absolute path to `main.cjs` as **one argument**. Add `--lang` and `zh-CN` as two more arguments for Chinese messages. English is the default and fallback. The adapter has no preference file.
3. Route all worker calls through that single connection. Separate processes have independent queues. The client performs initialization and calls the tools. No automatic client setup is provided.

## Walkthrough

Submit this object as the arguments of `submit`. A task definition exported from the simulator works directly.

```json
{
  "limit": 2,
  "leaseSeconds": 60,
  "maxAttempts": 2,
  "tasks": [
    {"id": "a", "title": "Review headings", "seconds": 4},
    {"id": "b", "title": "Check captions", "seconds": 6},
    {"id": "c", "title": "Summarize", "deps": ["a", "b"], "seconds": 3}
  ]
}
```

Call `claim` with `{"worker":"alpha"}` and then `{"worker":"beta"}`. Read each response's `claim` object. Call `complete` or `fail` with exactly `{"id":"a","receipt":"REPLACE_WITH_RETURNED_RECEIPT"}` using the actual ID and receipt for each assignment. After both succeed, another claim can take c. Failed attempts free their slot immediately. Ask for another claim to retry. Neither the queue nor the simulator performs the work.

| Tool | Arguments and effects |
| --- | --- |
| submit | One valid definition. Replaces a terminal graph only. Invalid graphs leave the prior queue intact. |
| claim | Distinct nonblank worker label up to 64 UTF-16 units. First ready task in input order, one live lease per worker. A null claim means the worker is busy, capacity is full, or nothing is ready. |
| complete, fail | Task ID and current receipt. Invalid, duplicate and expired receipts are rejected. A success unlocks dependents once every prerequisite succeeds. |
| status | Empty object. Reports tasks, attempts, lastFailure, active count, terminal, waitingOn, failedRoots, reason and Unix time in milliseconds. Receipts are omitted. |
| reap | Empty object. Returns IDs newly expired on this call and a snapshot. Claims, status and acknowledgements also check expiry. No timer runs in the background. |

A lease expires at or after its deadline. Expiry and explicit failure both consume the claimed attempt. Exhaustion marks that task failed and descendants blocked. Unrelated branches can still run. Retried work can occur more than once if a worker continues after expiry. Use idempotent operations and stop work when the lease expires. An expired receipt cannot commit a result. There is no lease renewal, durable history, result payload, global host limit, authentication or cross-process synchronization.

## Contract

- Use 1–64 tasks, limit 1–8 (default 3), leaseSeconds 1–86400 (60), maxAttempts 1–10 (2). All numeric inputs are integers. IDs are unique, case sensitive, 1–32 ASCII letters, digits, hyphens or underscores. Optional single-line title defaults to the ID and permits up to 120 UTF-16 units. Optional deps is a list of unique IDs. Cycles and missing references are rejected. Unknown fields are rejected.
- Optional seconds (1–3600, default 5) controls the simulator only. The server waits for real acknowledgements and uses wall time. A state report cannot be submitted as a definition.
- Supported protocol revisions are 2025-11-25, 2025-06-18, 2025-03-26 and 2024-11-05. A client must accept the negotiated version. Use initialize, notifications/initialized, ping, tools/list and tools/call. Frames over 524288 UTF-16 units are discarded with an error. Results are JSON encoded in `result.content[0].text`. Check `result.isError` and protocol errors. No batching or streaming results.
- For a manual handshake, run `node main.cjs` and send these lines in sequence, waiting for the initialization result first. After listing, use tools/call with the definition above.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
```

## 简体中文

解压整个适配器目录，使用 Node.js 20+。在目录中运行 `node main.cjs --lang zh-CN --help` 查看帮助。客户端选择 stdio，命令填 `node`，第一个参数单独填写 `main.cjs` 的绝对路径。需要中文提示时再加两个参数 `--lang` 与 `zh-CN`。缺省或无效值用英文，不写配置。所有参与者必须通过同一个连接调用，另起进程会得到空队列。

初始化后，用网页导出的任务定义或上方样例调用 `submit`，用 `{"worker":"alpha"}` 调用 `claim`。拿到任务后，在租期内将返回的 `id` 和 `receipt` 两项交给 `complete` 或 `fail`。空领取结果表示该执行者忙、并发已满或没有就绪任务。用 `status` 查看等待原因和失败源，用 `reap` 回收到期租约。失败或超时均消耗一次尝试，未到上限可重新领取。到期时旧回执立即失效，执行者应停止处理。任务应能安全重复执行。

单个进程只容纳一张图，全部结束后可重新提交。关闭进程即清空。仅供可信参与者协作，无身份认证，不执行命令、不启动 Agent、不上传数据、不改客户端设置。请勿提交秘密或把任务标题当指令。

MIT © 2026 xytlx. See [LICENSE](LICENSE).
