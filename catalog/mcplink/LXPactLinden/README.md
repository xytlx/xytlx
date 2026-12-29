# LXPactLinden

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


See what disappears when an MCP client reads only text or only structured data. Compare three views of one captured result, then create a reusable JSON copy with a text fallback.

[简体中文](README.zh-CN.md) · [Adapter guide](adapter/README.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Offline sample in the text-only view](docs/preview.png)

## Open and check

1. Double-click **LXPactLinden.html** in a current desktop browser. No installation, account, Node.js or server is needed for the page. The first example is synthetic.
2. Try **Text only**, **Structured only** and **Both**. In the sample, text keeps two instructions. The object keeps the route data. Both omit the map link. **Load sample** restores this example.
3. Choose **Open JSON** for a UTF-8 file, or replace the sample with a pasted tool result and select **Check result** (Ctrl or Command + Enter). File selection runs the check immediately. Correct any highlighted error and retry.
4. Select **Create draft**. Review the result, then **Copy JSON** or **Save JSON** to a new file. A blocked clipboard can be replaced with manual selection and copying. **Back to check** returns to the same view. The input file is never edited.

English is the default even with a Chinese system locale. Switch to 简体中文 in the header. The page remembers just that choice when local storage permits. Edits stay in memory until you close or reload the page. Save a copy before leaving. No network, analytics, accounts, external fonts or background access. The browser controls clipboard and download permissions.

## What the counts mean

Each content block and the optional object count as separate parts. Zero-based indexes follow input order. Text sizes are UTF-8 payload bytes. Object and non-text block sizes use compact JSON. Visible sizes exclude wrappers. Exact repeated strings, blank text, omitted media, missing channels, matching JSON blocks and tool errors are identified. A response with only a structured object is marked incomplete and can still be checked.

The [2025-11-25 MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) recommends a serialized JSON text fallback. Missing one is a compatibility risk. A whole text block matches when its parsed JSON is equivalent, ignoring object key order and spacing while respecting array order and value types. Drafts preserve original text in order and append the JSON only when needed. Existing duplicates remain. Rechecking a draft does not add a second fallback.

A structured-only client can still lose prose. No text is merged into the object. The tool has no output schema to validate and cannot repair chat history, reconnect to a server or predict a named client's behavior. It simulates three filters on the record you supply.

## CLI and assistant integration

Only the optional adapter needs Node.js 20+. Extract **LXPactLinden-Adapter.zip** and keep its files together. From source, use the `adapter` directory. Save the following as UTF-8 `result.json`.

```json
{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}
```

In that directory run the following in Windows Command Prompt or macOS Terminal. Pick a fresh output name to avoid shell overwrite. For PowerShell 7 use `Get-Content -Raw -Encoding utf8 result.json | node main.cjs check`.

```sh
node main.cjs --help
node main.cjs check < result.json
node main.cjs draft < result.json > new-draft.json
node main.cjs --lang zh-CN --help
```

For a local assistant, add a **stdio** server. Use `node` as the command and the absolute path to the extracted `main.cjs` as its first argument. No subcommand is needed. In the source tree the equivalent command is `node adapter/main.cjs`. Add `--lang` and `zh-CN` as separate arguments for Chinese help, descriptions and errors. The selection lasts for this process. Output keys and source data are language-independent.

Start or reconnect the server. Call **inspect_result** or **draft_result** with one argument named **record** containing the example object. No path or credentials are needed. For a manual check, run `node main.cjs` and send one request per line. Wait for the initialization response before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_result","arguments":{"record":{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"draft_result","arguments":{"record":{"content":[{"type":"text","text":"Gate 4"}],"structuredContent":{"open":true}}}}}
```

Expect replies with IDs 1, 2, 3 and 4. In reply 3, `result.structuredContent.fallback` is `missing`. The three views keep 6, 13 and 19 bytes respectively. In reply 4, `result.structuredContent` is

```json
{"content":[{"type":"text","text":"Gate 4"},{"type":"text","text":"{\"open\":true}"}],"structuredContent":{"open":true}}
```

Successful responses also include the same JSON serialized in a text block. The adapter only reads stdin and writes responses. Review the privacy policy of any connected assistant separately. Disconnect by removing the server entry.

## Limits and safety

- One CallToolResult or JSON-RPC 2.0 success envelope with a string or safe integer ID. Object-shaped structured data only. The utility checks channel shapes, without validating media or arbitrary extensions. Protocol errors and batches are unsupported.
- Up to 256 KiB per record, 300 blocks, 48 levels of nesting and 512 KiB per MCP line. Duplicate object keys and unsafe numeric conversions are rejected. Use strings for exact large numbers. A draft that would exceed the limits is refused.
- Projections and copies exclude non-text payloads, annotations, protocol metadata and extension fields. A nested `_meta` key inside the object withholds the object and prevents drafting. An empty result without usable text or an object cannot be exported. A copy keeps the response ID and explicit error flag. Literal text, including JSON already embedded in a string, and ordinary object fields are not scrubbed. Review before sharing.
- First release 0.1.1. No migration or automatic setup. Retain originals to revert any changes you apply elsewhere.

## Rebuild and verify

From the source root run `node build.cjs` to regenerate the root HTML from the UI, icon and adapter core using only Node built-ins. Use `node --test tests/core.cjs tests/adapter.cjs` to run the offline tests. Browser checks use separately installed Playwright and a desktop browser. See [testing](docs/testing.md) for exact steps.
