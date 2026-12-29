# LXTopoHazelwing stdio adapter 0.1.0

Generate a static SVG and an editable graph from explicit devices, ports and links. The adapter reads newline-delimited JSON-RPC from stdin and writes replies to stdout. It makes no network requests or device connections and does no discovery. It does not write a drawing file. The calling application decides where to save the result.

## Start from the ZIP

1. Extract **LXTopoHazelwing-Adapter.zip** into a folder you control. Keep `main.cjs`, `core.cjs`, this README and LICENSE together.
2. Use Node.js 22 or newer. Run `node --version` in a terminal to check. No package install is required.
3. In a client that supports local MCP stdio servers, add a server named `hazelwing`. Set its command to `node` and its sole argument to the **absolute path of the extracted main.cjs**. If Node is unavailable to the client, set the command to the full Node executable path. An example for clients using JSON follows. Replace the path and merge the entry into existing settings.

```json
{"mcpServers":{"hazelwing":{"command":"node","args":["<absolute path to main.cjs>"]}}}
```

4. Restart the server in the client, list tools, then call `hazelwing_draw` using the arguments below. Only provide data you are allowed to share with that client. Your host or model may retain it or process it remotely.

```json
{
  "language": "en",
  "graph": {
    "title": "Bench A",
    "devices": [
      {
        "id": "S1",
        "zone": "Rack",
        "kind": "switch",
        "ports": [
          "P1",
          "P2"
        ]
      },
      {
        "id": "V1",
        "zone": "Lab",
        "kind": "vm",
        "ports": [
          "eth0"
        ]
      }
    ],
    "links": [
      {
        "from": {
          "device": "S1",
          "port": "P1"
        },
        "to": {
          "device": "V1",
          "port": "eth0"
        },
        "label": "Bench data",
        "style": "data"
      }
    ]
  }
}
```

Use `language` equal to `en` (default) or `zh-CN`. In the result, save the decoded `structuredContent.svg` string as UTF-8 text with a .svg extension. Save `structuredContent.graph` as JSON to open in LXTopoHazelwing.html. The same object is serialized in the first text content block. Warnings use zero-based link indices. A reference to an unknown device or port suppresses that line while keeping it in the graph. A repeated endpoint produces a warning, including when used twice on one link.

## Terminal check

Open a terminal inside the extracted folder and run `node main.cjs`. The process waits quietly. Paste these four lines, pressing Enter after the last one. Stop with Ctrl+C or EOF. The notification has no reply.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"hazelwing_draw","arguments":{"graph":{"title":"Bench A","devices":[{"id":"S1","zone":"Rack","kind":"switch","ports":["P1","P2"]},{"id":"V1","zone":"Lab","kind":"vm","ports":["eth0"]}],"links":[{"from":{"device":"S1","port":"P1"},"to":{"device":"V1","port":"eth0"},"label":"Bench data","style":"data"}]}}}}
```

The input schema in `tools/list` defines all fields and enums. Maximum 512 KiB per line, 48 unique devices, 16 unique ports per device and 96 links. IDs, zones and port names are exact single-line strings of up to 32 characters, names and labels up to 48, and the title up to 64. Long visible labels may be abbreviated. Use the graph for full values. Invalid graph arguments return `isError`. Malformed protocol requests return JSON-RPC errors. Dense layouts may have crossings.

## 简体中文

解压后保留所有文件。确认 `node --version` 至少为 22。在支持本地 MCP 的客户端中添加 stdio 服务，命令填 `node`，唯一参数填解压后 `main.cjs` 的绝对路径。重启服务后调用 `hazelwing_draw`，将上方示例中的 `language` 改成 `zh-CN`。也可在解压目录运行 `node main.cjs`，按顺序输入上方四行请求试用。

将响应中解码后的 `structuredContent.svg` 另存为 UTF-8 SVG 文件，`structuredContent.graph` 存成 JSON 可继续编辑。提示中的连线索引从 0 开始。服务只读取显式输入，无探测、联网和自动写文件的操作。请自行确认上层客户端对数据的处理方式。

MIT · Copyright (c) 2026 xytlx
