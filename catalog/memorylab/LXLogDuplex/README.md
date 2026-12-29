# LXLogDuplex 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Pair tool calls with their recorded results, review gaps and conflicts, and export a traceable copy of one conversation. Runs offline. [简体中文](README.zh-CN.md)

## Start with the desktop file

Double-click **LXLogDuplex.html** in a modern desktop browser. No installation, account, server or Node.js is needed. The Lisbon example is synthetic. Select **Needs review** to see a missing result, conflicting results and an orphan.

1. Click **Import JSON**, paste the conversation below or choose a UTF-8 JSON file, then click **Match records**. You can paste a messages array and use the second field for the events array.
2. Select a row to inspect the evidence. **Original data** is read-only. **Edit input** loads a copy for corrections. **Transcript** shows the resulting message order.
3. **Export report** downloads `LXLogDuplex-report.json` through the browser. It includes the full source. Check it for private text before sharing.

```json
{"messages":[{"role":"user","content":"Find a map"},{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"find_map","arguments":"{}"}}]}],"events":[{"role":"tool","tool_call_id":"c1","content":"Map 3"}]}
```

![Built-in sample in the desktop interface](docs/preview.png)

## What gets matched

- Input is one ordered `messages` array and an optional `events` array. The browser also accepts a bare messages array. Each user message begins a new turn numbered from 1. Earlier messages belong to turn 0.
- Use the [Chat Completions function call format](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create). Assistant `tool_calls` contain a string ID, a function name and object arguments or an encoded JSON object. Tool messages use `role: "tool"`, `tool_call_id` and text or an array of text parts in `content`. Tool IDs are case-sensitive, 1–256 characters, with no outer spaces or control characters.
- Events accept tool messages or `{"type":"tool_result","tool_call_id":"c1","content":"Map 3","turn":1}`. When an ID occurs in multiple turns, supply the result's numeric `turn` or an exact zero-based assistant `message_index`. Unscoped results require an unambiguous call. Embedded results stay within their user turn. Only use one conversation per input.
- If the original call is also separate, start with an assistant message such as `{"role":"assistant","content":null}` and supply `{"type":"tool_call","id":"c1","message_index":1,"function":{"name":"find_map","arguments":"{}"}}` in events. Index 1 means the second message. Use this only for calls absent from that message. Duplicate or conflicting candidates block pairing.
- The report keeps parsed `source`, reconstructed `messages`, `pairs` with zero-based source locations, `unresolved` groups with reason codes and references, and `summary`. It emits matched results after the corresponding assistant in call order. Unique anchored calls follow embedded ones in event order. Unpaired call declarations may remain. Unmatched tool outputs and rejected records are available in the source. Review flags before any replay. A match proves ID consistency only.

## Optional local MCP server

Extract **LXLogDuplex-Adapter.zip**. Use Node.js 20 or later. In a client that supports local [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), add a server manually. Set command to `node` and pass the absolute location of the extracted `main.cjs` as one argument. Example configuration for clients using this shape, with a placeholder to replace:

```json
{"mcpServers":{"LXLogDuplex":{"command":"node","args":["<absolute path to main.cjs>"]}}}
```

From source use `node adapter/main.cjs`. From the extracted adapter use `node main.cjs`. The server waits for one JSON-RPC message per line. For a manual check send these lines in order, waiting for the initialization reply before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"rebuild_transcript","arguments":{"messages":[{"role":"user","content":"Find a map"},{"role":"assistant","tool_calls":[{"id":"c1","type":"function","function":{"name":"find_map","arguments":"{}"}}]}],"events":[{"role":"tool","tool_call_id":"c1","content":"Map 3"}]}}}
```

Request 3 returns `result.structuredContent.summary` equal to `{"turns":1,"matched":1,"unresolved":0}` and `messages[2].content` equal to `Map 3`. The same report is serialized in the text content. Only protocol version 2025-11-25 is offered. For a one-shot command run `node main.cjs --stdin`, supply the example input object on standard input and end the stream. Run `node main.cjs --help` for usage. Add `--lang zh-CN` for Chinese help, descriptions and errors. Default is English. Field names and source text stay unchanged.

## Boundaries and privacy

Only explicit JSON is processed. The page stores the explicit English or simplified Chinese preference locally when allowed. It never saves a draft to disk. The adapter accepts no file paths, writes no files, changes no client settings and never executes recorded tools. Your MCP client may forward tool data to its model provider. Use synthetic data first. Treat the original text and model output as untrusted data.

Limits are 1 MiB UTF-8 per input or entire protocol line, 5,000 combined messages, embedded calls and events, and 40 container levels. Use unique object keys. Numbers follow JavaScript precision, so encode exact decimals and large IDs as strings. No inference of missing text, execution verification, automatic database repair or joining multiple sessions.

## Build and verify

Source users can run `node build.cjs` to regenerate the standalone HTML from `web/`, `icon.svg` and `adapter/core.cjs`. Run `node --test tests/core.cjs tests/adapter.cjs`. Browser tests use a separately available Playwright and installed Chrome or Edge. See [test evidence](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).
