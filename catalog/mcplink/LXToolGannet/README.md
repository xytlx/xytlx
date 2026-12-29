# LXToolGannet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Search exported MCP tool lists offline, spot missing pages and share just the tool definitions an assistant needs. [简体中文](README.zh-CN.md)

![The offline tool index with sample data](docs/preview.png)

## Start with the browser

1. Double-click **LXToolGannet.html** in a modern desktop browser. No server, installation or account. The sample contains 24 synthetic tools from four sources. **Load sample** restores it.
2. Press **/** and enter `search`. Expand a function to inspect or copy its JSON. Click **+** for tools you want, then **Export selection** to download `selection.json`. **Export full catalog** includes every source, even with active filters.
3. To use your data, click **Import JSON**. Choose one or more local files, paste JSON, or do both. For a raw `tools/list` response without a source, fill in the source box. Import every related page together. Use the checkbox to append new sources. An invalid import leaves the current index intact. Click the count of names in multiple sources to compare collisions.
4. Export before closing or reloading. Only your explicit English or 简体中文 choice is retained in local storage when available. A new or invalid setting defaults to English. Imported text stays as supplied. Clipboard access is optional. If copying fails, use the keyboard shortcut on the selected text.

## Catalog format

Try [sample.json](adapter/sample.json) or paste this into the browser.

```json
{
  "pages": [
    {"source":"Desk","tools":[],"nextCursor":"p2"},
    {"source":"Desk","cursor":"p2","result":{"tools":[
      {"name":"find","description":"Locate a record","inputSchema":{"type":"object","properties":{"term":{"type":"string"}},"required":["term"]}}
    ]}},
    {"source":"Map","tools":[
      {"name":"find","description":"Search places","inputSchema":{"type":"object","properties":{"region":{"type":"string"}}}}
    ]}
  ]
}
```

Each page has a source and either a direct `tools` array or a `result` object containing it. The first page omits `cursor`. Add the **request** cursor to the outside of each subsequent response, preserving the exact previous `nextCursor`. Omit `nextCursor` on the last page. Use a single page, an array or the `pages` wrapper. The browser can supply one fallback source per import. CLI and server inputs need explicit sources.

Pages may arrive out of order. Correct any missing, repeated, cyclic or disconnected links before retrying. Tool names must be unique within a source. Each tool needs a name and `inputSchema.type` of `object`. Descriptions are optional strings. Export rebuilds one page per source and preserves the tool objects, including metadata. It drops transport envelopes, pagination and original formatting. Keep the original pages for audit purposes.

## Connect an assistant

Use **LXToolGannet-Adapter.zip** and Node.js 20 or later. Extract the whole archive, then open a terminal in its folder. From the source tree use `cd adapter` first.

```sh
node main.cjs --help
node main.cjs --source sample.json check
node main.cjs --source sample.json search record
node main.cjs --source sample.json get Desk find
node main.cjs --lang zh-CN --help
```

The sample check returns `{"count":2,"sources":2,"pages":3,"shared":1}`. The `search` command accepts an optional query, exact source and numeric offset in that order. Quote a phrase containing spaces. To skip a filter use `""`. CLI subcommands read one UTF-8 catalog from stdin when the source flag is absent.

In your client's local MCP settings select **stdio**. Set the command to `node` and supply the following as three separate arguments. Replace both path placeholders with absolute paths. Keep the script and catalog in trusted local folders.

```json
{"command":"node","args":["<absolute path to main.cjs>","--source","<absolute path to selection.json>"]}
```

Start with `sample.json` to verify the connection. The browser and adapter have no automatic link. Replace the file argument with your export and restart the service to load a new snapshot. Only `search_tools` and `get_definition` are exposed in file mode. The process reads the named regular JSON file once. It rejects links, UNC paths and URLs. Use a genuinely local disk. Mapped or synchronized drives may involve other software.

For a manual check, run `node main.cjs --source sample.json`. It waits on stdin. Send each line separately, waiting for initialization to succeed. Close stdin to end the session.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_tools","arguments":{"query":"record"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_definition","arguments":{"source":"Desk","name":"find"}}}
```

Response 3 contains the following JSON in `result.content[0].text`.

```json
{"total":1,"items":[{"source":"Desk","name":"find","description":"Locate a record","shared":true}],"nextOffset":null}
```

Response 4 contains `source` and the full `definition` with a required `term`. Search uses case-insensitive substring matching for all words across name, source and description. Optional `name` is a partial match and `source` is exact. Pass `nextOffset` back as `offset` with the same filters until null. Fetch by exact, case-sensitive pair.

For a temporary session run `node main.cjs` (or `node adapter/main.cjs` at source root). Send the first two lines above, then the following before searching. A successful import replaces this session's index. An invalid catalog preserves it. No disk access is offered through tool arguments.

```jsonl
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"index_catalog","arguments":{"catalog":{"pages":[{"source":"Desk","tools":[{"name":"find","description":"Locate a record","inputSchema":{"type":"object"}}]}]}}}}
```

Add `--lang zh-CN` before a subcommand or in the server arguments for Chinese help, descriptions and errors. Default and unknown preferences use English. Protocol keys and catalog values stay unchanged. This adapter implements MCP 2025-11-25 stdio with newline-delimited JSON-RPC 2.0, initialization, ping, tool discovery and calls. Check JSON-RPC errors and `isError` before using results.

## Limits and privacy

- This is a static index. It never connects to source servers, executes a listed command, edits client configuration or changes a client's lazy-loading behavior. Refresh the snapshot when definitions change. Clients need working stdio MCP support.
- Review descriptions, metadata and schemas as untrusted data. Remove secrets and ensure permission before importing or sharing. Every definition in the supplied catalog can be retrieved by the connected client. Export only a safe subset. The application has no network calls, analytics or background data writes. Your client, clipboard, browser and download location have their own privacy settings.
- UTF-8 JSON only. Up to 4 MiB per catalog and per entire input line including its envelope, 128 sources, 1,024 pages, 10,000 tools, 64 KiB per compact definition, 48 levels of JSON nesting. Labels use 1–80 characters for sources and 1–128 for names. Opaque cursors use 1–2,048. String limits use JavaScript code units. Use unique JSON keys and safe integer values. Numeric precision follows JavaScript. The tool checks structure and pagination, without full JSON Schema validation or reference resolution.
- A query uses up to 256 characters. Summaries include at most 160 description characters. The server returns 10 by default, up to 20, or one definition. Each JSON-RPC output line is limited to 160 KiB. Browser pages show 12 matches.

## Build and verify

**LXToolGannet-Source.zip** contains the complete source and tests. At its root run `node build.cjs`, `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. The build regenerates the standalone HTML using only Node built-ins. [Testing](docs/testing.md) covers browser checks and tested versions. Compare files with **SHA256SUMS.txt** before use.

Version 0.1.1 is the first release. Keep earlier exports for rollback. Stop the process, remove its client entry and reopen a saved catalog to restore your data. [MIT license](LICENSE) · [Rights](RIGHTS.md)
