# LXBudgetTansy stdio adapter 0.1.0

Pack whole turns and their attachments from a client with local MCP stdio support. Node.js 22+ is the only runtime requirement. The program reads UTF-8 JSON-RPC lines from stdin and writes one response per request to stdout. It waits for input when started alone. It does not start a web server.

## Connect

1. Extract the adapter ZIP. Leave `core.cjs`, `main.cjs` and `LICENSE` together. Check `node --version` in a terminal.
2. Add a stdio server in your MCP client. Use `node` as the command and the full path of `main.cjs` as a single argument. If the host cannot find Node, use the absolute path to its executable. Choose a separate argument `--lang=zh-CN` for Simplified Chinese descriptions and errors. The default is English. A client using `mcpServers` may accept this example after you replace the placeholder.

```json
{
  "mcpServers": {
    "lx-budget-tansy": {
      "command": "node",
      "args": ["<absolute path to extracted main.cjs>"]
    }
  }
}
```

3. Restart the connection and look for `budget_tansy_pack`. No package install, API key, network or filesystem permission for user content is needed. The adapter does not store preferences, transcripts or logs. Keep the language switch in the client command if desired. Check your client’s own handling of content and logs.

## Smoke test without a client

From the extracted folder run `node main.cjs`. Send these four lines one at a time, without wrapping a line or adding headers. Expect initialization, no reply to the notification, a tool schema and a result with `remaining` equal to 25. Close stdin or press Ctrl+C to stop.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"budget_tansy_pack","arguments":{"window":100,"reserve":30,"fixedSystems":[1],"requiredTurns":[2],"messages":[{"role":"system","content":"Use metric units.","tokens":10},{"role":"user","content":"Review the old log.","tokens":25},{"role":"assistant","content":"There was a gap in May.","tokens":25},{"role":"user","content":"Draft a checklist.","tokens":20}],"attachments":[{"turn":2,"name":"scope.txt","text":"Visit six sites.","tokens":15}]}}}
```

## Tool fields

- `window` is required and positive. `reserve` defaults to 0. Use whole numbers from 0 to 1,000,000,000 for counts. Per-call `lang` can be `en` or `zh-CN`.
- `messages` contains 1–2,000 entries with `role`, string `content`, optional `name` and optional `tokens`. Leading `system` messages default to fixed. `fixedSystems` selects their one-based numbers. Empty means exclude all system entries.
- Each `user` starts a turn with its subsequent `assistant` and `tool` entries. Set `requiredTurns` to a list of one-based turn numbers. The rest compete newest first. Groups that do not fit are skipped. Output retains original order.
- An assistant with `tool_calls` may have null content. Include 1–128 calls each with a unique string `id`, `type` of `function`, and a `function` object with `name` and string `arguments`. Supply exactly one adjacent `tool` response with matching `tool_call_id` for each call. No calls are executed.
- `attachments` accepts up to 500 entries with a one-based `turn`, `name`, and `text` or `tokens` or both. Text is appended to the user message after two line breaks, a bracketed name and a line break. Without text, space is reserved and the original must be supplied separately. No file is opened. Names and IDs are limited to 256 characters.
- Include message framing and attachment separators in supplied counts. Missing counts use approximate character weights, one token per four ASCII characters or one per other code point, rounded up per field, plus four per estimated message. Tool data is included. Verify the final request with your model tokenizer. The server cannot account for hidden prompts, tool definitions or runtime changes.
- Keep compact tool arguments within 1 MiB and each transport line within 2 MiB. Invalid framing, methods and unknown tools produce JSON-RPC errors. Tool input errors set `isError` with a correction message.

## Read the result

The tool returns the plan in `structuredContent` and as JSON text. If `ok` is false, `isError` is true and `deficit` shows how many tokens to free before trying again. The server emits no partial message list on that path. A feasible plan can have zero messages if all optional turns were skipped.

Check `estimated`, `messages`, `used`, `remaining` and `omitted`. An omitted group can be disabled, too large (`capacity` and the shortfall at selection time), over the mandatory budget (`required_overflow`) or waiting for that conflict to be resolved (`blocked`). Group `start` is a zero-based source index. Output attachment `turn` refers to the source. `messageIndex` is its zero-based position in the output. If `references` is positive, the attachments with `reference: true` still need to be supplied. Review before sharing.

## 简体中文快速操作

解压到单独目录，用 `node --version` 核对 Node.js 22 或更高版本。在 MCP 客户端添加本地 stdio 服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径，第二个参数可填 `--lang=zh-CN`。重连后调用 `budget_tansy_pack`。也可以在解压目录执行 `node main.cjs --lang=zh-CN`，逐行粘贴上面的四行请求。正常返回剩余量 25。

窗口总量用 `window`，回复预留用 `reserve`。系统消息编号和必留轮次编号分别用 `fixedSystems` 与 `requiredTurns`，均从 1 开始。每条用户消息开启一轮。附件用 `turn` 关联，提供正文时追加到对应用户消息，仅给计数时需另附原件。检查 `ok`、`omitted` 和 `references`。超限时根据 `deficit` 调整。缺少明确计数时为近似估算，请用目标模型的分词器核实。服务不读取附件路径，不联网，不记录对话。客户端有自己的隐私设置。

MIT · Copyright 2026 xytlx. Independent compatibility implementation.
