# LXEffortLinnet 0.1.0

An offline recommendation tool for comparing task constraints with a user-supplied model table. No provider calls or quota updates.

## Use the adapter

Extract **LXEffortLinnet-Adapter.zip** completely. With Node.js 20 or later on your PATH, open a terminal in the extracted directory. In the source tree use the `adapter` directory. No packages or API keys are needed.

Run one job in PowerShell 7. Read the help with `node main.cjs --help`.

```powershell
Get-Content -Raw -Encoding utf8 example.json | node main.cjs route
```

In a POSIX shell use `node main.cjs route < example.json`. Replace `example.json` with your setup file. Pass `--lang zh-CN` for Chinese help, explanations and errors. English is the default, including for unknown locale values. CLI and MCP language is process-local. JSON keys, identifiers, effort codes and supplied strings remain unchanged. Invalid CLI input produces an error on stderr and exit code 2. A valid task with no match returns a stopped result and exit code 0.

### Connect a desktop assistant

1. Choose a local **stdio** server in a client that supports MCP 2025-11-25. Set the executable to `node` and the first argument to the absolute path of the extracted `main.cjs`. Supply each argument separately. If the client cannot find Node, use its absolute executable path.
2. For clients accepting `mcpServers`, replace the placeholder below. Use forward slashes or JSON-escaped backslashes. Keep existing entries. Other clients may use different settings.

```json
{
  "mcpServers": {
    "effort": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "en"]
    }
  }
}
```

3. Start the server from the client and check that `route_tasks` appears. It accepts the **contents** of a setup as arguments, including one task or a batch. A server started by hand with `node main.cjs` waits for protocol messages. Stop it with EOF or stop the client. Only the client can act on the recommendation. Check its privacy settings before sharing data with an assistant.

After initialization and the initialized notification, this one-line example calls the tool.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"route_tasks","arguments":{"models":[{"name":"Bench","context":8000,"quota":3,"available":true,"efforts":["medium","high"],"cost":2}],"tasks":[{"name":"Review","complexity":3,"tokens":2100}]}}}
```

Expected fields in `result.structuredContent.routes[0]` are `{"task":"Review","status":"routed","model":"Bench","effort":"medium"}`. The same report appears as JSON in text content. Set tokens to 8001 to get `stopped` and a null model. Errors in the input document use `isError`, protocol errors use JSON-RPC errors. UTF-8 messages use one line per frame, up to 1 MiB including the envelope. No paths are resolved from arguments.

## Setup fields

`models` contains 1–24 unique names with `context` (positive token capacity), `quota` (remaining requests), `cost` (1–9, lower wins), `available` (boolean), and nonempty `efforts` from low, medium, high and xhigh. `tasks` contains 1–100 unique names with `tokens` (zero or more), `complexity` (1–5) and optional `units` (positive request count, default 1). Both support optional lists `tags` and `features`. All labels on a task must match the model exactly. Optional task `pin` has `model` and optional exact `effort`. An invalid choice stops routing.

Optional `rules` and `previousRules` accept `priority` (cost, quota or fit), `maxCost` (default 9), `reserve` (default 0) and `floors` (five minimum levels, default low, low, medium, high, xhigh). Each task checks quota independently. The lowest supported sufficient effort is used unless pinned. Previous rules enable a comparison. Use `tools/list` for full constraints.

## 命令行与助手接入

完整解压 **LXEffortLinnet-Adapter.zip**，准备好 Node.js 20 或更高版本。在解压目录打开终端，使用源码时进入 `adapter` 目录。无需安装依赖包或填写密钥。

在 PowerShell 7 中运行以下命令。把 `example.json` 换成网页保存的配置即可处理自己的任务。

```powershell
node main.cjs --help --lang zh-CN
Get-Content -Raw -Encoding utf8 example.json | node main.cjs route --lang zh-CN
```

使用 POSIX 终端时运行 `node main.cjs route --lang zh-CN < example.json`。命令行和 MCP 每次启动独立指定语言，默认英文，未知值回退为英文。语言影响说明、错误和推荐理由，JSON 键名、状态码、强度代号及用户输入保持原样。无效输入向标准错误写入提示并退出，退出码为 2。正常试算即使停止推荐，退出码仍为 0。

### 手动接入助手

1. 在支持 MCP 2025-11-25 的客户端中添加本地 **stdio** 服务。运行程序填 `node`，第一个参数填已解压的 `main.cjs` 绝对路径。若客户端找不到 Node，填写 Node 可执行文件的完整路径。
2. 只有采用 `mcpServers` 格式的客户端才适用下例。替换尖括号及其中内容，路径用正斜杠或 JSON 转义的反斜杠。保留其他服务，逐个填写参数。

```json
{
  "mcpServers": {
    "effort": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "zh-CN"]
    }
  }
}
```

3. 由客户端启动并检查 `route_tasks` 是否出现。请让助手把配置的 JSON 内容作为参数，可传单项任务或一批任务。单独运行 `node main.cjs` 会等待协议消息，关闭标准输入或在客户端停止即可退出。接入前请核实客户端是否将参数发送到外部服务。

完成初始化和 initialized 通知后，下面是一条实际调用消息。

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"route_tasks","arguments":{"models":[{"name":"Bench","context":8000,"quota":3,"available":true,"efforts":["medium","high"],"cost":2}],"tasks":[{"name":"Review","complexity":3,"tokens":2100}]}}}
```

在 `result.structuredContent.routes[0]` 中能看到 `{"task":"Review","status":"routed","model":"Bench","effort":"medium"}`，文本结果也包含同一份 JSON。将 tokens 改为 8001，结果为 `stopped` 且模型为空。输入文档校验失败返回 `isError`，协议错误返回 JSON-RPC 错误。每行一条 UTF-8 消息，含协议外层最多 1 MiB，不从参数读取文件路径。

模型和任务字段请参照 example.json 与 tools/list。每项任务独立核对请求额度，按自填规则选取满足要求的最低支持档位。模型最多 24 个，任务最多 100 项。服务仅给建议，不调用模型，不修改客户端配置。MIT 授权见 LICENSE。
