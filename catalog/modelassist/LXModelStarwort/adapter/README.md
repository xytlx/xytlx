# LXModelStarwort 0.1.1

Compare explicit local model memory budgets without loading a model. Cache grows linearly across equal independent sessions. Unspecified overhead, allocation policies and model limits can change the outcome. English is the default. The language argument changes help, descriptions and explanatory text while JSON keys remain stable. MIT © 2026 xytlx. See LICENSE.

## Optional CLI and assistant connection

Use Node.js 20 or later with no package installation. Extract **LXModelStarwort-Adapter.zip** into a folder, keep all files together and open a terminal in it. In the source archive the equivalent folder is `adapter/`.

```powershell
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --schema
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare --lang zh-CN
```

On macOS or a POSIX shell use `node main.cjs compare < example.json`. Edit a copy of the example to change the numbers. Input is one UTF-8 JSON object on standard input. An error exits with status 2. Keep the top-level `cases` property alone when reusing a browser report. The browser accepts the same input format.

```json
{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}
```

Expected for Lake: one copy of 4 GiB weights plus 1 GiB cache and 1 GiB fixed overhead uses 6 GiB. A 1 GiB reserve brings planned memory to 7 GiB. Check `results[0]` for `remainingBytes = 1073741824`, `maxContext = 8192`, `status = "within"`. Changing context to 8193 produces a shortage of 262144 bytes.

### Connect manually

1. In a client supporting local MCP stdio servers, add a server with command `node` and an absolute path to the extracted `main.cjs` as its first argument. Choose the Node executable explicitly if it is outside the client's PATH. A client with a JSON settings file may support the following format. Replace the example path, using forward slashes on Windows. Omit the last two arguments for English.
2. Save and reconnect through your client. Check that `compare_memory` appears. Ask it to compare the supplied `cases` object. Confirm the numbers above. The client launches the process. No listener, background installation or automatic client changes are involved.
3. For a direct protocol check run `node main.cjs` and send the four lines below in order, waiting for initialization before sending the notification. A quiet terminal before input is expected. The response to id 3 contains `result.structuredContent.results` and the same JSON in text. Close stdin to stop.

```json
{
  "mcpServers": {
    "LXModelStarwort": {
      "command": "node",
      "args": [
        "/absolute/path/to/main.cjs",
        "--lang",
        "zh-CN"
      ]
    }
  }
}
```

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_memory","arguments":{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}}}
```

The adapter speaks [MCP 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), including ping. Unsupported versions receive the supported version for the client to accept or decline. Each input line, or the entire CLI batch, is limited to 65,536 bytes. Invalid tool values return `isError`. Malformed messages return JSON-RPC errors. The tool does no networking, probing, file input, logging or configuration. A connected client may forward inputs and results under its own settings. Avoid private data.

### Input and result reference

- 1–32 cases, each with a 1–64 character single-line name and all fields shown. Use JSON numbers, no separators. `unit` is GiB or GB. `budget` is positive available capacity. `fixed` and `reserve` are nonnegative, in that unit. Each is at most 1,000,000 units.
- `mode` is `gpu`, `cpu`, `unified` or `split`. For split use the main budget for the GPU and add `"cpu":{"budget":12,"fixed":1,"reserve":2,"weightPercent":40,"cachePercent":25}`. The remaining shares go to the GPU. Percentages are 0–100.
- Use exactly one weight input: `{"bytes":4294967296}`, `{"size":4}` in the selected unit, or `{"parameters":8000000000,"bits":4.5}` (total count × effective bit width ÷ 8). Bits range from 0.01 to 128. Byte counts and parameter counts are positive safe integers.
- For cache use a positive `bytesPerToken` or `{"measuredBytes":1073741824,"tokens":4096,"sessions":2}`. Divide measured total **cache alone** by measured tokens per session and session count. Use a representative measurement for the chosen model and runtime.
- `context` and measured `tokens` are integers from 1 to 2,147,483,647. `sessions` is 1–4096. Set `uncertainty` to 0–99 percent. It scales weights and cache together, leaving fixed costs and reserve unchanged. These are sensitivity bounds, with no probability attached.
- `pools` gives nominal, low-cost and high-cost breakdowns in bytes. `usedBytes` excludes reserve. `plannedBytes` includes it. `remainingBytes` is signed. `shortfallBytes` is the positive deficit or zero. The minimum balance across pools drives the summary. Per-session maximum is the smallest pool ceiling, floored after dividing capacity left after weights, fixed costs and reserve by cache growth per session times session count. A pool without cache growth contributes the input ceiling if fixed obligations fit. Zero means no positive context fits.
- `maxContextLow` uses the high-cost bound. `maxContextHigh` uses the low-cost bound. Status codes are `within` (the upper cost fits), `edge` (nominal balance zero and no deficit in range), `uncertain` (range reaches both sides of the limit), and `over` (deficit even at low cost). Use the byte fields for close calls. Displayed units are rounded. Calculations use decimal representations of parsed JavaScript numbers. Avoid extra digits beyond their precision.

---

默认英文，语言参数只改变帮助、工具描述与解释性文字，JSON 字段和枚举值保持不变。缓存按等长独立会话线性增长。未计的开销、分配策略和模型上限仍可能影响运行。

## 命令行与接入助手

日常使用只要打开网页。接入助手或批量调用才需要 Node.js 20 及以上版本。解压 **LXModelStarwort-Adapter.zip** 并保留同目录的文件，在该目录打开 PowerShell。源码包中对应目录是 `adapter/`，无需安装依赖。

```powershell
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --schema
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare --lang zh-CN
```

macOS 终端可执行 `node main.cjs compare < example.json`。复制一份示例再修改数值。命令行从标准输入接收一个 UTF-8 JSON 对象，错误时退出码为 2。把网页导出的文件用于 CLI 或工具调用时，仅保留顶层的 `cases` 字段。网页也可直接导入下面的内容。

```json
{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}
```

Lake 的 4 GiB 权重只计一次，缓存共 1 GiB，固定开销 1 GiB，实际计入 6 GiB。另留 1 GiB 安全空间，计划占用为 7 GiB。`results[0]` 中的 `remainingBytes` 为 1073741824，`maxContext` 为 8192，`status` 为 `within`。上下文改为 8193 时，缺口为 262144 字节。

### 手动接入 MCP

1. 在支持本地 stdio 的客户端中添加服务器。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。如果客户端找不到 Node，请在命令中指定该可执行文件的完整路径。下例适用于采用此 JSON 结构的客户端。替换示意路径，Windows 也可以写正斜杠。去掉最后两个参数即可使用英文。
2. 保存设置并在客户端重新连接，确认出现 `compare_memory`，传入上面的对象并核对数值。由客户端启动本地进程。工具不会安装后台服务或改写配置。
3. 也可以执行 `node main.cjs`，逐行输入下面的协议消息，收到初始化响应后再发第二行。启动后等待输入时没有提示属于正常现象。编号 3 的响应含 `result.structuredContent.results` 及内容相同的文本。关闭标准输入即可结束。

```json
{
  "mcpServers": {
    "LXModelStarwort": {
      "command": "node",
      "args": [
        "/absolute/path/to/main.cjs",
        "--lang",
        "zh-CN"
      ]
    }
  }
}
```

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_memory","arguments":{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}}}
```

协议为 [MCP 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)，支持 ping。协商时返回所支持的版本，由客户端决定是否接受。每行协议输入或整份 CLI 输入最多 65,536 字节。工具输入错误返回 `isError`，协议格式错误返回 JSON-RPC 错误。服务端不联网、不探测硬件、不按输入读取文件、不记日志、不配置客户端。助手客户端可能按其自身设置转发数据，避免提供敏感内容。

### 输入和结果

- 1 至 32 个方案，每个名称为 1 至 64 个单行字符。数值用 JSON 数字。可用空间 `budget` 大于零，固定开销 `fixed` 和安全预留 `reserve` 非负，三者按 GiB 或 GB 填写，上限均为 1,000,000 个所选单位。
- `mode` 可填 `gpu`、`cpu`、`unified` 或 `split`。拆分时主预算归 GPU，另加 `"cpu":{"budget":12,"fixed":1,"reserve":2,"weightPercent":40,"cachePercent":25}`，明确 CPU 权重和缓存百分比，各为 0 至 100，余下分给 GPU。
- 权重三选一。实际字节 `{"bytes":4294967296}`，所选单位的大小 `{"size":4}`，或总参数量与有效位宽 `{"parameters":8000000000,"bits":4.5}`，相乘后除以 8 得字节。位宽范围 0.01 至 128。字节总数和参数个数均为正安全整数。
- 每词元缓存用正数 `bytesPerToken`。也可输入 `{"measuredBytes":1073741824,"tokens":4096,"sessions":2}`，按实测**缓存本身**的总字节除以每路词元数和实测路数。测量应对应相同模型和运行条件。
- `context` 和 `tokens` 为 1 至 2,147,483,647 的整数，`sessions` 为 1 至 4096 的整数。`uncertainty` 为 0 至 99 的百分数，权重与缓存同步增减，固定开销和预留保持不变。上下界用于比较假设，不能解释为置信区间。
- `pools` 按内存池输出基准、低开销、高开销三组字节数。`usedBytes` 不含预留，`plannedBytes` 包含预留。`remainingBytes` 为带正负号的余量，`shortfallBytes` 为缺口或零。汇总取各池最小余量。每路上限按可用空间扣除权重、固定开销和预留，除以每词元缓存与并发路数的乘积后向下取整，各池取最小值。某池无缓存增长且固定用量放得下时，按输入上限计算。零表示无法再容纳一个词元。
- `maxContextLow` 是高开销下的保守上限，`maxContextHigh` 是低开销下的上限。状态 `within` 为预算内，`edge` 为基准恰好用尽且区间不超限，`uncertain` 为有可能超限，`over` 为按最低开销仍有缺口。显示数值会舍入，临界情况请核对字节。计算使用 JavaScript 解析后的数字对应的十进制表示，避免输入超过其精度的多余位数。
