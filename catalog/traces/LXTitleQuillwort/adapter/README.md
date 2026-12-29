# LXTitleQuillwort · MCP stdio · 0.1.0

Maintain an in-memory session index or pass an explicit snapshot. Use Node.js 22 or newer. Extract all files together. No package installation is needed.

## Connect

1. Check `node --version` in a terminal. In your MCP host create a local **stdio** server. Use `node` as the command and the full path to the extracted `main.cjs` as one argument, including any spaces. In a source checkout the file is under `adapter/`.
2. For hosts that use an `mcpServers` object, merge the entry below into your configuration, replacing the placeholder. Preserve existing entries. For Chinese descriptions, append two more arguments, `--lang` and `zh-CN`. English is the default. A direct launch with `node main.cjs` waits silently for JSON-RPC messages. End stdin or press Ctrl+C to stop.
3. Start or refresh the connection in your host. After initialization its tool list should show `tquill_update` and `tquill_query`. Use one process per independent index. A restart clears memory.

```json
{
  "mcpServers": {
    "titlequillwort": {
      "command": "node",
      "args": ["<absolute path to extracted main.cjs>"]
    }
  }
}
```

## Try the tools

Use this argument object with **tquill_update**. To inspect the result without committing it, add `"preview":true`. A successful update returns the complete `structuredContent.snapshot`, the number of protected rows skipped by the rule and the IDs with conflicts.

```json
{
  "sessions": [
    {"id":"s-1","title":"Survey","project":"West"},
    {"id":"s-2","title":"Survey","project":"East"}
  ],
  "edits": [{"id":"s-2","name":"Eastern transect","aliases":["profile"],"color":"green"}],
  "rule": {"template":"{project} / {title}"}
}
```

Use **tquill_query** with `{"query":"profile"}`. The result includes `s-2` and its manual name. Use **tquill_update** with `{"sessions":[{"id":"s-2","title":"New survey"}]}`. The new source title leaves the manual name intact.

- Supply the parsed JSON object exported by the HTML page as `snapshot` to start from that index. In an update this **replaces the base in memory** on success. To merge an additional index, put its rows in `sessions`. With no snapshot, calls use existing memory. An explicit snapshot in a query leaves memory unchanged.
- Updates merge session metadata by case-sensitive string ID, then apply `edits`, then `rule`. An edit can set `name` (empty restores the source), `aliases` (replacement array) or `color` (ink, blue, violet, cyan, green). An explicit name resolves competing manual titles. Use `rule.ids` for selection and `rule.contains` to match source title or project. Tokens are `{project}`, `{title}`, `{id}` and `{n}`. Manual names are skipped.
- Query options are `id` (exact), `query` (substring), `conflictsOnly`, `offset` (0–5000) and `limit` (1–100, default 50). Results include `total` and `matches`. Set `language` to `en` or `zh-CN` on either tool to localize its messages.
- Save just the returned **snapshot object** as UTF-8 JSON to reuse it in a fresh tab or process. The same result is also encoded as JSON in `content[0].text`. The service accepts data, never filesystem paths. Send only the listed metadata fields. It does not open files, contact an assistant, or write a private database.
- Each UTF-8 JSON-RPC frame occupies one line, up to 4 MiB. Protocol version 2025-11-25. Up to 5,000 records per update and 1.5 MiB per compact index. IDs up to 160 UTF-16 units, projects 120, names and aliases 200, up to 32 values per list. See the input schemas in `tools/list`. Invalid tool inputs return `isError`. Malformed RPC and unknown methods or tools return JSON-RPC errors. No automatic persistence or network service. Your host may store or forward tool data. Review its settings before sharing sensitive metadata.

## 简体中文

1. 将压缩包完整解压。用 `node --version` 确认版本为 22 或更高。在 MCP 主机中新建本地 stdio 服务。命令填 `node`，第一个参数为解压后 `main.cjs` 的绝对路径，路径含空格也只占一个参数。需要中文说明时再加两个参数 `--lang`、`zh-CN`。上方为一种常见配置格式，请替换路径占位符并保留原有配置。直接运行没有欢迎文字，进程会等待输入。
2. 连接后将上方示例参数交给 `tquill_update`，再用 `tquill_query` 查询 `{"query":"profile","language":"zh-CN"}`，可找到 `s-2`。附加 `"preview":true` 可预演更新。先合并会话，再编辑，最后执行跳过手动名的规则。查询支持精确 ID、关键词、仅冲突和分页。
3. 将网页下载的 JSON 对象放入 `snapshot`。更新成功时会用此快照作为新的基础，增量记录放在 `sessions`，也可以在此传入另一份索引的记录数组。查询传入快照不会改动内存。取出结果中的 `structuredContent.snapshot` 单独存为 UTF-8 JSON，即可在网页或下一次会话导入。
4. 服务只接收数据，不接受本机文件路径。进程结束后内存清空。单行请求上限 4 MiB，单次最多 5,000 条记录，紧凑索引上限 1.5 MiB。请在发送敏感元数据前检查主机的留存与联网设置。

[MIT License](LICENSE)
