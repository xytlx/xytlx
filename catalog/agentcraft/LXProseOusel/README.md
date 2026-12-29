# LXProseOusel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Check an assistant's draft against your project glossary, even if a term occurs only once. Decide on each suggestion and export a revised copy. [简体中文](README.zh-CN.md)

![Reviewing a field note with a bilingual glossary](docs/preview.png)

## Open the offline editor

Download **LXProseOusel.html** and double-click the saved file in a current desktop browser. No server or sign-in is needed. If you have the source ZIP, extract it first and open the same HTML file. The initial page is a fictional example.

1. Click a yellow phrase, then **Accept** or **Skip**. Try **Undo**. A decision changes just one occurrence. To revisit it, choose the mark again.
2. For your own project, choose **Glossary**. Import a JSON array or clear the example glossary and add terms. Save each term. Export the JSON for future drafts. The example glossary stays active until replaced.
3. Choose **New draft** to paste text or **Open file** for a UTF-8 text or Markdown file. A change to the original text or glossary starts a new review.
4. Use **Clean preview** and **Copy text**, or **Export draft** to download a new UTF-8 file. Pending and skipped text stays intact. Download your work before closing or refreshing. The page never writes back to the selected source.

English is the default even on a Chinese system. Choose 简体中文 or English at the top. Only that explicit choice is stored in local browser storage where available. An invalid value falls back to English. Browser-managed dialogs may use another language. The page does not contact a network or read the clipboard. Copy is user-initiated. If blocked, copy the selected preview manually.

## Example glossary

```json
[
  {"from":"old","to":"new","caseSensitive":false,"wholeWord":true,"exceptions":["old town"]},
  {"from":"进行分类","to":"分类"}
]
```

Only `from` and `to` are required. Use separate rules for different capitalizations if needed. Leave whole word off for most Chinese phrases. The checker skips a term when it appears inside one of that rule's exception phrases. It skips occurrences already spelled exactly like the preferred form. The leftmost match wins, then the longest at that position, then the first rule. Replacements are made once against the original. No repeat counting, grammar inference or model modification is performed.

Common backtick spans, backtick or tilde fences, Markdown destinations and explicit URLs are protected. Link labels remain editable. This is a literal scanner with limited Markdown recognition. Review complex nested markup, malformed delimiters, shortcut references, HTML and URLs without a scheme or www. Editing pasted text uses the browser's line endings. File input is decoded as UTF-8 without retaining a byte-order mark.

Allow at most 2 MiB per file or protocol request, 60,000 UTF-16 units per draft, 120 rules, 120 units per term, 12 exceptions of 240 units each per rule and 1,000 findings. Split very dense documents outside code blocks. See [matching semantics](adapter/README.md#rules-and-limits).

## Optional assistant connection

Extract **LXProseOusel-Adapter.zip** into a folder. Keep all files together. With Node.js 20+ available, run `node main.cjs --help` there. For direct CLI use run `node main.cjs analyze`, supply `{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}]}` on standard input, then end input. The [adapter guide](adapter/README.md) explains EOF, revision and language switches.

For MCP choose a local stdio server in your client. Use `node` and the absolute path to the extracted `main.cjs` as separate fields. Replace the placeholder in this example if your client accepts JSON. Use forward slashes on Windows. Reconnect and verify the two tools. From source, `node adapter/main.cjs` starts the server directly.

```json
{"mcpServers":{"LXProseOusel":{"command":"node","args":["/absolute/path/to/main.cjs","--lang","en"]}}}
```

To verify manually, send each line separately in order. Wait for initialization before the notification. Review the third response before the last request.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_draft","arguments":{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"revise_draft","arguments":{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}],"accept":["1ud60p1-4"]}}}
```

The analysis returns IDs `1ud60p1-0` and `1ud60p1-4`. Only the second is approved here. Expect `{"text":"old 新","applied":1}` in `result.structuredContent`. Send the same text and rules for both calls. Never reuse IDs after editing. The adapter processes only the supplied values, does not read draft paths or modify client settings, and makes no network requests. Your assistant client may transmit content independently. Check its privacy settings first.

## Source and testing

**LXProseOusel-Source.zip** contains the source, tests, adapter and offline HTML. From the extracted project folder, run `node build.cjs` to rebuild the identical single file. Run `node --test tests/core.cjs tests/adapter.cjs` with Node.js 20+. See [test details](docs/testing.md) for desktop browser checks and coverage limits. No runtime packages are required.

Version 0.1.1 · [MIT](LICENSE) · [Rights](RIGHTS.md)
