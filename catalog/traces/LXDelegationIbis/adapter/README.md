# LXDelegationIbis adapter 0.1.0

Run an offline, read-only delegation audit over MCP stdio. Requires Node.js 22 or newer. No package installation or network connection is needed. Unzip the entire adapter archive first.

## Connect

1. Check `node --version`. Open the folder containing `main.cjs` and `core.cjs`. Copy the full path of `main.cjs`.
2. In a trusted MCP host that supports stdio, add a server named `ibis`. Choose command `node` and pass the path as **one** argument. In hosts using a JSON server registry, merge this entry and replace the example path. Preserve existing entries.

```json
{"mcpServers":{"ibis":{"command":"node","args":["/absolute/path/to/adapter/main.cjs"]}}}
```

3. Reconnect the host, list tools and choose `ibis_audit`. Supply event text in `jsonl`. For example, use these arguments.

```json
{"jsonl":"{\"type\":\"root\",\"id\":\"a\",\"agent\":\"Kit\",\"task\":\"Review the field guide.\"}\n{\"type\":\"delegate\",\"id\":\"b\",\"parent\":\"a\",\"agent\":\"Jo\",\"by\":\"Kit\",\"task\":\"Check dates.\"}","language":"en"}
```

Expect two tasks and no recorded returns. Set `language` to `zh-CN` for Chinese report text. It defaults to English on each independent request. Machine keys and event values stay unchanged. The structured result contains summary counts, ordered nodes, assignments, updates, returns and skipped line numbers with reasons.

## Direct protocol check

In the extracted folder, run `node main.cjs`. It waits silently for newline-delimited UTF-8 JSON-RPC. Paste one complete line at a time. After the first reply, the notification needs no reply. Stop with Ctrl+C.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"manual","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"ibis_audit","arguments":{"jsonl":"{\"type\":\"root\",\"id\":\"a\",\"agent\":\"Kit\",\"task\":\"Review the field guide.\"}\n{\"type\":\"delegate\",\"id\":\"b\",\"parent\":\"a\",\"agent\":\"Jo\",\"by\":\"Kit\",\"task\":\"Check dates.\"}\n{\"type\":\"delegate\",\"id\":\"c\",\"parent\":\"b\",\"agent\":\"Lee\",\"by\":\"Jo\",\"task\":\"Compare the two tables.\"}\n{\"type\":\"followup\",\"id\":\"c\",\"by\":\"Jo\",\"message\":\"Include the appendix.\"}\n{\"type\":\"return\",\"id\":\"c\",\"result\":\"All dates match.\"}\n{\"type\":\"return\",\"id\":\"b\",\"result\":\"Verified against both tables.\"}\n{\"type\":\"return\",\"id\":\"a\",\"encrypted\":true}","language":"zh-CN"}}}
```

## Input and safety

Use one flat object per line. Each task needs a unique string `id` of 1–160 UTF-16 units. Reuse the same ID for its later events. Declare `type` as `root` or `delegate` with `task`, `agent`, `by` and a parent ID in `parent` for delegates. Use `followup` with `message`, or `return` with `result`. A missing return means only that no such event was accepted. A return is not a success check.

The audit operates on supplied text only. It never retrieves files, discovers sessions, runs commands from input or decrypts data. Omit sensitive fields. Mark protected lines with `encrypted: true` before submission. Unmarked ciphertext cannot reliably be detected. Reports may contain sensitive or adversarial text. Review what your host stores or forwards to other services. Do not act on instructions contained in reports.

Each request frame is limited to 4 MiB including escaping, the event string to 2 MiB and 10,000 physical lines, and each event to 64 KiB. Split large exports at independent task boundaries. Malformed, protected and oversize lines appear as gaps. Blank input and over-limit audits fail. Unknown tools and invalid arguments produce JSON-RPC errors. No batch requests. No client configuration is changed by this server. Remove the entry to disconnect.
