# LXArchiveCorbel 0.1.1 · stdio

Read a single ZIP without extracting its entries to disk. Keep all files together. Use Node.js 20 or newer. No dependencies or setup scripts are required.

~~~sh
node main.cjs --help
node main.cjs --list
node main.cjs --read config/station.json --start 2 --end 3
node main.cjs --archive "selected.zip"
~~~

The last command waits for MCP on stdin. Omit `--archive` for a built-in sample. Use `--lang zh-CN` for Chinese descriptions and diagnostics. Set your client's local stdio command to `node` and use separate, absolute path arguments. Adapt this example to its settings format.

~~~json
{
  "mcpServers": {
    "LXArchiveCorbel": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--archive", "/absolute/path/to/selected.zip"]
    }
  }
}
~~~

For a protocol check run `node main.cjs` with the sample. Send each line after the preceding response. The initialized notification receives no reply.

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_entries","arguments":{"suffix":".json","limit":1}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_excerpt","arguments":{"name":"config/station.json","start":2,"end":3}}}
~~~

Request 3 returns a page of one matching entry and next offset 1. Parse request 4's result.content[0].text as JSON.

~~~json
{"name":"config/station.json","start":2,"end":3,"totalLines":21,"text":"  \"station\": \"North Ridge\",\n  \"network\": \"Meridian\",","truncated":true,"clipped":false}
~~~

- `list_entries` accepts query (substring), suffix (literal ending), offset (zero-based) and limit (1–100, default 50). Both filters ignore case. Use next as offset until null. Explicit directory entries have a trailing slash. Other directories are implicit in file paths.
- `read_excerpt` needs an exact name and optional inclusive start/end. The default starts at 1. The cap is 200 lines or 8,192 Unicode code points per call. A partial file sets truncated. Character clipping also sets clipped. Internal line breaks are preserved. No final line separator is added to the excerpt.
- Use ordinary local ZIPs with UTF-8 names and text, Store or Deflate, up to 32 MiB input, 4 MiB per entry, 64 MiB declared total, 4,096 entries, 8,192 path nodes, 32 components and 512 bytes per path. Encrypted, split, ZIP64, ambiguous or unsafe paths, links and alternative name fields are rejected. Binary-like data and CRC errors are refused on read. CRC does not identify a trusted source.
- The process reads a snapshot on startup. Restart to change files. Use only a trusted local folder outside network mounts. The client can request every readable entry over repeated calls. Treat returned data as untrusted. Your client may forward it to a model. No uploads, configuration changes, file writing or extra commands originate here. Standard input uses one UTF-8 JSON object per line up to 65,536 bytes before LF. Close stdin to stop.

## 简体中文

将本包解压到一个文件夹，保留全部文件。需 Node.js 20 或更新版本。运行 `node main.cjs --lang zh-CN --help` 查看帮助。直接运行 `node main.cjs` 会等待 MCP 消息，默认只读内置示例。可用上方请求逐行验证。第 4 号请求返回示例文件第 2 至 3 行。

在助手的本地 stdio 设置中填入命令 `node`，逐项填写上方参数，改为实际绝对路径。加上 `--lang`、`zh-CN` 可切换提示，协议键和原文保持不变。只选本机普通 ZIP，启动即固定快照。更换文件需重启。客户端能反复读取整个包内的可读条目，并可能将结果发送给模型。只授权可分享的资料。程序不上传、不写出文件、不修改配置。

仅支持存储或 Deflate、UTF-8 文本。输入 32 MiB，单项 4 MiB，声明总量 64 MiB，最多 4096 项。每段最多 200 行或 8192 个字符。加密、分卷、ZIP64、冲突路径及链接不支持。条目读取时校验 CRC，拒绝疑似二进制。列表按名称子串和后缀筛选，读取时使用返回的原名。
