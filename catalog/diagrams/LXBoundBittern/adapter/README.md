# LXBoundBittern 0.1.0 · local MCP server

Render a bounded context map, glossary, contracts and review findings in one tool call. This folder stands alone. It needs Node.js 22 or newer and no packages.

1. Extract the whole adapter archive. Keep `main.cjs` and `core.js` together.
2. In a terminal, check `node --version`. For a quick local check from this folder run `node main.cjs`. It waits quietly for newline-delimited JSON-RPC on standard input. Stop with Ctrl+C before connecting your client.
3. In your client's local MCP settings add a stdio server. Use command `node` with the single absolute path to `main.cjs` as its argument. Replace the example path below. Use the full path to the Node executable if your client cannot find it. The exact configuration container depends on your client.

```json
{"mcpServers":{"bittern":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

4. Reconnect the client. Look for `bittern_map` in its tool list. Use the following **arguments** in the tool inspector. The value of `model` is the same JSON object exported by the HTML workspace.

```json
{
  "locale": "en",
  "model": {
    "title": "Reservations",
    "contexts": [
      {"name":"Booking","owner":"Desk","terms":[{"name":"Stay","definition":"A booked interval","aliases":["Visit"]}]},
      {"name":"Access","terms":[{"name":"Pass","definition":"A time-limited entrance grant"}]}
    ],
    "contracts": [
      {"from":"Booking","to":"Access","name":"Entry grant","type":"ACL",
       "mappings":[{"from":"Stay","to":"Pass","rule":"Set validity to the stay interval."}]}
    ]
  }
}
```

The result includes one missing owner. Read `structuredContent.svg` as an SVG string, `termsCsv` and `contractsCsv` as UTF-8 table strings and `warnings` as review groups with members. The same object is serialized in the first text content block. The client decides where to save files. No server file access, credentials, logging or connections are needed. Your MCP client may share data with a model provider. Check that policy separately.

## Input rules

Use English (default `en`) or Simplified Chinese (`zh-CN`) via the optional locale argument. Model keys, enums and user data stay unchanged. Names are matched exactly for references. Context names and local canonical terms must be unique after case, whitespace and NFKC normalization. Aliases are review evidence and cannot be used as references. Rules are plain text.

- Required title (1–80 characters), contexts (1–24) and contracts (0–48). Each context has a name (1–48), optional owner (up to 64) and terms (0–24).
- Each term has a name (1–48), definition (1–240) and optional aliases (up to eight strings of 1–48).
- Each contract needs a name (1–64), type, from and to. Optional mappings (up to 24) require from and to term names and allow a rule up to 240 characters.
- CS customer/supplier, ACL anti-corruption layer, CF conformist, PL published language and OHS open host service run upstream to downstream. SK shared kernel and P partnership are symmetric. A mapping still reads from the first boundary to the second.
- One-line fields only. No unknown fields. Keep compact model JSON within 256 KiB and each UTF-8 protocol line within 1 MiB. Use a small subset if your client truncates large tool responses. Table values beginning with formula-like characters are prefixed with an apostrophe. Import CSV columns as text.

The protocol target is 2025-11-25. Send initialize, notifications/initialized, tools/list and tools/call using newline-delimited JSON-RPC 2.0. Invalid method or request envelopes return protocol errors. Invalid models set isError and identify the field. Change that field and retry. No HTTP listener or automatic installation.

## 简体中文

解压整个目录，确认已安装 Node.js 22 或更新版本。在支持本地 stdio 的 MCP 客户端中添加命令 `node`，参数为解压后的 `main.cjs` 绝对路径。重连后调用 `bittern_map`，把网页导出的 JSON 作为 `model` 对象传入。设置 `locale` 为 `zh-CN` 可获得中文提示。结果中的 `svg`、`termsCsv`、`contractsCsv` 和 `warnings` 分别是图、术语表、契约表和预警。服务不写文件，也不联网。请检查客户端对模型数据的处理方式。
