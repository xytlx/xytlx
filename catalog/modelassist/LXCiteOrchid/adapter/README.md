# LXCiteOrchid adapter 0.1.1

Generate independent model and software references and methods drafts from supplied metadata. No install step or package dependencies. Use **Node.js 20+**. Extract the entire ZIP together, then open a terminal in that folder.

## Quick check

Run `node main.cjs --help`. In PowerShell, try the fictional example below.

~~~powershell
'{"runs":[{"model":{"name":"Petal","version":"r3","key":"petal"},"software":{"name":"Loom","version":"1.2","key":"loom"},"params":"seed = 27"}]}' | node main.cjs --format methods
~~~

Expected output on stdout follows. Guidance on stderr may also appear.

> We ran the model Petal (version r3) [petal] using Loom (version 1.2) [loom]. The run settings were seed = 27.

Use `--format report` for every output and field warnings, `bibtex`, `ris` or `methods` for plain output, or `json` for re-importable input. Use `--lang zh-CN` for Chinese. Pass one UTF-8 project on stdin. Use the browser’s JSON export directly. No filename arguments.

## Connect to an assistant

Choose a local stdio server in the client, set the executable to `node`, and pass the absolute path to the extracted `main.cjs` as one argument. If needed, supply the full path to Node. Leave out `--format`. Replace the example path. This example applies to clients supporting an mcpServers configuration.

~~~json
{
  "mcpServers": {
    "LXCiteOrchid": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--lang", "en"]
    }
  }
}
~~~

Restart the client and list tools. Call `format_citations` with the example object. For a manual check, run `node main.cjs` and send the lines below one at a time, waiting for the initialize response before the notification.

~~~json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"check","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"format_citations","arguments":{"runs":[{"model":{"name":"Petal","version":"r3","key":"petal"},"software":{"name":"Loom","version":"1.2","key":"loom"},"params":"seed = 27"}]}}}
~~~

Response 3 returns `isError: false`, the methods string above, two bibliographic entries and missing-source warnings in `result.structuredContent`. The same report is available as JSON text in content. Protocol version 2025-11-25. UTF-8, one JSON message per line, up to 1 MiB. Close stdin to stop.

## Data and limits

Use 1–20 runs. Each requires objects `model` and `software` with optional strings `name`, `version`, `author`, `id`, `url`, `date`, `accessed` and `key`. The run may include a `params` string. Optional project flag `sample: true` marks fictional data. Inspect tools/list for lengths. Dates use YYYY-MM-DD. Use one literal author credit and a bare DOI or other identifier. Names are needed for export. Check entries[].issues, missingParams and generated keys before using the drafts. Prefer author-recommended citations. No remote verification.

The adapter reads stdin and writes results to stdout. It does not open source links, store data, configure the client or launch commands. The host may transmit or log arguments and results. Avoid secrets. Stop the client and remove the local server entry to disconnect.

## 简体中文

完整解压后在该目录打开终端，使用 Node.js 20 或更新版本。运行 `node main.cjs --lang zh-CN --help` 查看帮助。将上方 PowerShell 示例中的参数改为 `--lang zh-CN --format methods` 可生成中文方法段落。用 `--format report` 查看全部结果与缺项。网页导出的 JSON 可以直接作为标准输入。

接入助手时新建本地 stdio 服务，命令填 `node`，参数依次填解压后 main.cjs 的绝对路径、`--lang`、`zh-CN`，不要加 `--format`。重启客户端后在工具列表选择 `format_citations`。每次 1 至 20 组，每条消息至多 1 MiB，每组分别提供 model 和 software 对象。程序不联网，客户端可能记录或发送数据。不要填写密钥。引用为自制草稿，优先采用作者指定引用。
