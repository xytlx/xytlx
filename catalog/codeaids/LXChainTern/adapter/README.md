# LXChainTern adapter · 0.1.1

Use Node.js 20 or later. Extract **all** files from LXChainTern-Adapter.zip into one folder. Open a terminal there. In the source tree, open the adapter folder first. No package installation or credentials are needed.

## CLI

Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. Try this in PowerShell.

```powershell
'{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}' | node main.cjs plan
```

The result contains `"next":["orbit/relay#12"]`. The matching retarget for #12 goes from `sync` to `main`. Replace `plan` with `plan --markdown --lang zh-CN` for a Chinese report. Pipe a UTF-8 JSON file with `Get-Content -Raw -Encoding utf8 stack.json | node main.cjs plan` in PowerShell 7. The program reads standard input only. A failed CLI request returns a nonzero status and a short stderr message.

## Connect an assistant

1. Check that the client can run `node`. In the client's local MCP server settings add a stdio command named LXChainTern. Set the command to `node` or its absolute executable path.
2. Supply the absolute path of the extracted `main.cjs` as the first argument. For Chinese descriptions and errors, append `--lang` and `zh-CN` as separate arguments. The default is English. There is no stored CLI preference.
3. Save in the client, reconnect and check that `plan_stack` appears. Give it the object inside the CLI example. Tell the assistant to return the next batch, unmet prerequisites and proposed branch changes. The client controls where it sends prompts and tool results. Check its privacy settings first.

Example for clients with an mcpServers map. Replace the placeholder and use forward slashes or escaped backslashes. Configuration keys vary by client.

```json
{"mcpServers":{"lxchaintern":{"command":"node","args":["<ABSOLUTE_PATH_TO_MAIN.CJS>"]}}}
```

## Raw check

Run `node main.cjs`. The process waits silently. Send the following lines separately in order, waiting for the first reply before the initialized notification. The notification has no reply. End input to stop the server.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_stack","arguments":{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}}}
```

The last response has `result.isError=false` with JSON in `result.structuredContent` and the same plan in the first text block. Protocol errors have JSON-RPC error objects. Invalid tool data returns a tool error. One UTF-8 line per request, 1 MiB maximum. Supports MCP 2025-11-25 over stdio, including ping. No HTTP endpoint.

## Input and assumptions

Use an object with 1–100 records in `prs`. Each requires `repo` (owner/repo), `number` (positive integer), `head` and `base` (branch names up to 128 characters). Optional fields are `title` (up to 240 characters), `headRepo`, `state` (open, closed or merged), `draft` (boolean), `review` (pending, approved or changes_requested) and `dependsOn` (up to 16 numbers or owner/repo#number strings). Unknown reviews default to pending when omitted. Use the canonical fields above for MCP. The CLI also accepts an array of PRs or a saved plan.

Optional `roots` replaces the shared list main, master, develop, trunk. Include 1–24 trusted branch names. Optional `steps` is an ordered list of objects with `id` (owner/repo#number) and `action` (merge or close). Remove the last step to undo. Approval, open state, no draft and satisfied prerequisites are required for merge. Closing does not satisfy prerequisites. An explicit dependency alone cannot retarget a branch.

Read `nodes[].prerequisites`, `unmet`, `issues`, `order`, `review`, `next`, `retargets` and `history`. IDs use lowercase repository names. A number in the order is a graph position. Only `next` indicates simulated readiness. Verify branches, review validity, CI and repository policies separately. Inputs stay in memory, with no account access, logging to disk, remote actions or client configuration changes.

## 简体中文

解压全部文件，在该目录使用 Node.js 20 或以上。日常命令为 `node main.cjs plan --markdown --lang zh-CN`，从标准输入传入上面的 JSON。接入助手时手动添加本地 stdio 服务，命令为 `node`，第一个参数填解压后的 main.cjs 绝对路径，另加两个参数 `--lang` 和 `zh-CN`。重连后调用 `plan_stack`。样例应得到 #12 可处理，建议把目标从 sync 改为 main。服务只做离线推演。请核实客户端本身的数据传输设置。
