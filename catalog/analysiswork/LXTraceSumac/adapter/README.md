# LXTraceSumac adapter 0.1.0

Compare recorded runs and return sample-level evidence through a local CLI or stdio client. MIT © 2026 xytlx.

## Optional CLI and MCP server

Extract **LXTraceSumac-Adapter.zip** completely. In the folder containing `main.cjs`, use Node.js 20 or later. No npm install, credentials or background service are required. In a source checkout the same folder is `adapter/`. Open PowerShell there and try the following commands.

```powershell
node main.cjs --help
'{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}' | node main.cjs --analyze
```

The second command reads one UTF-8 JSON argument object from standard input and prints one report. To analyze your own data, replace the CSV text or supply an array of flat JSON records as `data`. Use `--lang zh-CN` for Chinese help, descriptions and errors. Machine keys, data and issue codes remain stable. For repeated use, retain the language flag in your local launcher or client configuration. The server writes no preferences or files.

For an assistant, add a local **stdio** server in a client supporting MCP 2025-11-25. Set the command to `node` and the first argument to the full path of the extracted `main.cjs`. In clients using `mcpServers`, merge this entry into the existing settings and replace the placeholder. Use forward slashes in JSON paths on Windows. If the client cannot find Node, use the full path of the Node executable as the command.

```json
{
  "mcpServers": {
    "trace-sumac": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "en"]
    }
  }
}
```

Reconnect the client, find `analyze_runs` and provide only records you intend the client to see. To check the wire format manually, start `node main.cjs` and send these lines in order. Wait for the initialize reply before the notification. Stop with EOF or Ctrl+C.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_runs","arguments":{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}}}
```

Request 3 returns `result.structuredContent` and a JSON text equivalent. Expect median 3, Q1 2, Q3 4, IQR 2, fences −1 and 7, observed whiskers 1 and 4, and one high outlier with ID `e`, value 30 and CSV line 6. The notification has no reply.

### Arguments and results

- `data` is required. Use UTF-8 header CSV with commas, a JSON array or its serialized text. Quote commas, embedded line breaks and double quotes according to CSV conventions. Keep headers unique. Provide long identifiers as strings.
- `mapping` overrides field detection. Example: `{"group":"tool","id":"request","value":"duration","unit":"u","time":"timestamp"}`. The default columns are `group`, `value`, `id`, `unit`, `time`. The last three are optional. An empty string disables an optional column. Give every mapped field a distinct column.
- `unit` selects the exact unit when several exist. It labels a single-unit dataset when no unit column is mapped. No conversion is performed. `groups` is a nonempty array of exact group names. `sort` supports `median`, `iqr`, `name` and `count` (largest count first).
- `groups` in the result includes counts, Q1, median, Q3, IQR, fences (`lower`, `upper`), whiskers (`low`, `high`) and flags. `issues` lists rejected row locations and reasons. `excluded` counts rows outside filters. `outliers` identifies samples, groups, values, time and side. CSV counts the physical starting line including the header. JSON counts from 1. If IDs are missing, use the locator.
- Errors in tool input return `isError`. Unknown methods and tools return protocol errors. Correct the input and retry. The service consumes a single JSON-RPC object per UTF-8 line, up to 2 MiB. Nothing else is written to protocol stdout.

### Limits and privacy

Use one comparable metric per analysis. Up to 1 MiB of data, 10,000 rows, 64 columns, 60 groups per comparison and 256 UTF-16 code units per field. Measurements must be decimal numbers, zero or absolute magnitudes from 1e−100 to 1e100. JavaScript number precision applies at input and output. For each sorted group, interpolate at zero-based positions (n − 1)p for p = 0.25, 0.5 and 0.75. Comparisons use integer scaling of the parsed numbers' round-trip decimal forms. Only values strictly outside Q1 − 1.5 IQR and Q3 + 1.5 IQR are flagged. A flag calls for review. It does not establish failure or cause.

The adapter accepts inline data only. It does not read paths, contact models, execute input, save data or configure other apps. Your client may log or relay messages under its own policy. Remove sensitive fields before use. To disconnect, remove just this server entry from the client.

# 简体中文

## 命令行与助手接入

完整解压 **LXTraceSumac-Adapter.zip**。需要 Node.js 20 或以上版本，无需安装 npm 包。在包含 `main.cjs` 的文件夹中打开 PowerShell。从源码使用时该文件夹为 `adapter/`。

```powershell
node main.cjs --lang zh-CN --help
'{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}' | node main.cjs --analyze
```

第二条命令通过标准输入接收一个 UTF-8 JSON 参数对象，输出统计报告。自己使用时，把 `data` 替换为 CSV 文本或扁平 JSON 对象数组。`--lang zh-CN` 切换帮助、工具描述和错误文案。参数名、输出键、问题代码与原始数据不翻译。需要记住语言时，把参数保留在本机启动命令或客户端设置中。服务不会在磁盘上写偏好文件。

接入助手时，在支持 MCP 2025-11-25 的客户端新增本地 stdio 服务。命令填写 `node`，首个参数填写解压后 `main.cjs` 的绝对路径。使用 `mcpServers` 的客户端可将下方条目合并到原有设置中，并替换路径占位符。Windows 路径在 JSON 中可使用正斜杠。若客户端找不到 Node，将命令改为 Node 可执行文件的完整路径。

```json
{
  "mcpServers": {
    "trace-sumac": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "zh-CN"]
    }
  }
}
```

重新连接后查找 `analyze_runs`。若要手动检查协议，可在解压目录运行 `node main.cjs --lang zh-CN`，逐行输入以下消息。等初始化响应返回后再发第二行通知。每条请求限一行 UTF-8 JSON，最多 2 MiB。结束时发送 EOF 或按 Ctrl+C。

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_runs","arguments":{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}}}
```

第 3 号请求的 `result.structuredContent` 与文本 JSON 应给出相同数据。Q1 为 2，中位数为 3，Q3 为 4，四分位距为 2。围栏为 −1 和 7，实际须端为 1 和 4。离群样本只有第 6 行的 e，数值为 30。初始化通知没有响应。

- `mapping` 可传 `{"group":"tool","id":"request","value":"duration","unit":"u","time":"timestamp"}` 覆盖自动映射。可选列传空字符串表示停用。
- `unit` 必须准确匹配单位。没有单位列时它只为数值加标签。`groups` 可传要比较的实验组名称数组。`sort` 支持 `median`、`iqr`、`name` 升序和 `count` 降序。
- `groups` 返回各组统计量及并列、小样本和常量标记。`lower`、`upper` 表示围栏，`low`、`high` 表示实际须端。`issues` 列出排除原因与行号，`excluded` 为筛掉的行数，`outliers` 提供样本证据。若 `isError` 为真，按提示修正参数后可直接重试。
- 只接受直接传入的数据，不接受路径，不自动配置客户端，不写用户资料。客户端可能另行记录消息或发送给模型，使用前请移除敏感字段。停用时仅移除该服务条目。

输入上限为 1 MiB、10000 行、64 列、每次比较 60 组，每字段最多 256 个 UTF-16 代码单元。采用第 7 型分位数和 1.5 倍四分位距围栏，只标记严格超出围栏的样本。小样本应谨慎解释。
