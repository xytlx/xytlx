# LXSchemaBelfry

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Follow local JSON Schema and OpenAPI JSON references from their source to a concrete target. See which document, pointer or anchor is missing, where a reference loops back, and where version declarations change.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

## Start with the offline page

Double-click **LXSchemaBelfry.html** in a modern desktop browser. No server, installation, account or Node runtime is needed for this page.

1. Try **Follow reference** on the preloaded sample, then select **district**. The inspector shows the missing anchor and the available anchor in its resource. Click a path segment to return.
2. Choose **Add files** for UTF-8 JSON documents, or **Paste JSON** to enter a virtual name and document. Your first import replaces the sample. The file picker supplies basenames only. For folders, enter names like `models/city.json` manually. The pencil changes the in-memory document.
3. Review links across the collection or filter the current list. **Export report** downloads all links, declarations, notes and tasks in JSON. A report is not a backup. Keep your original files and copy any edited content you need before closing the tab.

![English workspace with a local sample](docs/preview.png)

Only an explicit English or Simplified Chinese choice is saved locally. Missing or invalid preferences use English. With storage blocked, switching works for this session. Clipboard access is requested only when you choose Copy. The page makes no network requests. Review filenames, URIs and pointers in reports before sharing.

## Connect a local assistant

Extract **LXSchemaBelfry-Adapter.zip** together. Use Node.js 20+ with no npm packages. In a client supporting MCP 2025-11-25, add a local stdio server manually. Use `node` as the command and the full path of `main.cjs` as the first argument. Add `--lang` and `zh-CN` to localize descriptions and task instructions. The adapter defaults to English independently of the page. Field names and status codes remain stable.

Run `node adapter/main.cjs` from source, or `node main.cjs` from the extracted adapter directory. Use `--help` for a summary. The server waits for JSON-RPC on standard input. Send each line separately, waiting for the initialize response before the notification.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"trace_schema","arguments":{"documents":[{"name":"a.json","content":{"$ref":"b.json#City"}},{"name":"b.json","content":{"$defs":{"city":{"$anchor":"City","$ref":"lost.json"}}}}],"target":"a.json#"}}}
```

The final reply gives `links[0].to` = `b.json#/$defs/city`, then `links[1].status` = `missing` and `links[1].via` = 0. One task identifies a missing document. The same report appears in `result.structuredContent` and as JSON text. See [adapter usage](adapter/README.md).

Supply the actual JSON values in every request. Omit `target` for all references. For a scoped trace, use a virtual name and optional fragment. Definition catalogs are entered through references or explicit targets. The first path to each node is retained. Collection-wide declarations, custom dialect notices and duplicate IDs remain visible. The adapter does not read files by name, fetch URLs, set up clients, or save documents. Your chosen client may log or transmit its inputs and outputs.

## Scope and limits

- Resolution includes local fragments, relative files, scoped `$id`, JSON Pointer escapes, percent encoding and plain-name anchors. Names are unique, case-sensitive relative slash paths of up to 240 characters. Use no colon, question mark, hash, backslash, empty segment or dot segment in a name. References may use `..` within the supplied root. HTTP(S) identifiers can only match explicitly supplied resources. No remote fallback.
- A recursive link is informational. Cycle detection uses the static graph of references and structural children, excluding definition catalogs from implicit descent. A version change compares declarations and does not prove incompatibility.
- The scanner targets common JSON Schema and OpenAPI 3.x layouts. It skips example and literal data in common locations. Unfamiliar vocabularies, older draft-specific rules, unusual OpenAPI objects and legacy identifiers may need manual inspection. Dynamic scope, full validation, YAML, schema merging and conversion are outside scope. Duplicate JSON keys and numbers follow JavaScript parsing rules.
- Up to 64 documents, 1 MiB UTF-8 serialized document array, 96 nesting levels, 30,000 nodes, 1,024 references, 1,024 notes, 1,024 declarations and 2,048 characters per indexed path or reference. File selection also limits the raw batch to 1 MiB. MCP accepts at most 2 MiB per line. The page retains 64 navigation steps, suggests up to eight anchors and previews 80 lines or 8,000 characters. Copy uses the full formatted node.

## Source and checks

Extract **LXSchemaBelfry-Source.zip**. From its project directory run `node build.cjs` to rebuild the standalone HTML and `node --test tests/core.cjs tests/adapter.cjs` to exercise the resolver and real stdio processes. Browser checks use separately provided Playwright. Verify release files with **SHA256SUMS.txt**. To stop using the tool, close the page or stop the local client process and remove any entry you added.

[Rights and compatibility](RIGHTS.md)
