# LXSectionArbor

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Split Markdown or structured sections into bounded retrieval passages, inspect the original lines behind each passage and export a reversible JSONL file. All processing runs locally.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline passage viewer with a heading tree and length rulers](docs/preview.png)

## Start in a desktop browser

1. Double-click **LXSectionArbor.html** in a recent desktop Edge or Chrome browser. There is no installation or server. The first document is a fictional sample.
2. Choose **Open file** for UTF-8 Markdown, text or JSON, or **Paste text** and **Split text**. Change the limit, unit and overlap to recalculate. The tree jumps to the first passage in a section. **Locate** highlights the exact source. The copy button copies the literal passage.
3. Choose **Export JSONL** after the reconstruction check passes. The download contains one JSON object per line for the entire document, including sections outside the current view. Check your browser's downloads. Back up your input before closing or refreshing the page.

The viewer starts in English even on a Chinese system. Only an explicit English or 简体中文 choice is saved locally. Invalid preferences fall back to English. If storage is blocked, switching still works in the tab. No account, tracking, upload, remote asset or automatic file access. Clipboard use requires a click and may be blocked, in which case select the displayed text manually. The page never writes back to your input. Exported passages and clipboard data contain source text.

## What counts as a section

- Markdown supports ATX headings (one to six hashes followed by whitespace or end of line), single-line Setext titles, backtick and tilde fences, indented code, common lists and pipe tables. A fence extends to its closing marker or EOF. Headings start new sections and remain in the source. Prefaces have an empty path. Equal names receive separate sequential IDs. Skipped levels attach to the closest preceding shallower heading.
- For JSON use an array in document order, for example `[{"level":1,"title":"Grove","text":"Oak\n"},{"level":2,"title":"Plot","text":"Fir"}]`. Each object has only an integer `level` from 1 to 6, a nonblank single-line `title` and nonempty literal `text`. Positions refer to the concatenated text fields without inserted separators. `record` is the original zero-based array index. JSON syntax and title metadata are outside the reconstructed body.
- This is a pragmatic subset. Nested containers, multiline Setext titles, HTML and complex Markdown extensions may need explicit sections. The tool cannot infer missing levels from PDFs. It performs no summarization, full-text search, reranking, database storage, tokenization or cost estimation.

## Bounds and reconstruction

`limit` is an integer from 4 to 65,536. `unit` is `chars` (Unicode code points, including line breaks) or `bytes` (UTF-8). `overlap` is an integer from 0 to one less than the limit. The viewer starts at 320 characters with 32 overlap. The adapter defaults to 320 and 0. Send the same settings for identical results.

Each limit includes the repeated prefix, excluding metadata. A prefix comes only from the previous passage's new text within the same section. It may shrink to fit a whole block or scalar. Blocks larger than the cap are marked in `splitBlocks`. Splits favor lines, then nearby whitespace, then a code point. A grapheme, CRLF pair or code line can span a boundary. A fragment of a table or fence need not be valid standalone Markdown.

A passage's `path` lists heading labels. `section` and `parent` identify the current and parent sections within this document. `range.chars`, `range.bytes` and `range.utf16` are zero-based half-open ranges including overlap. `range.lines` gives one-based inclusive lines. The UI numbers passages from 1. JSON `index` starts at 0. The viewer formats headings and trims display whitespace. Use Locate or JSONL for the literal source.

To rebuild in JavaScript, use `passages.map(p => p.text.slice(p.overlap.utf16)).join('')` in index order. This is checked against the input before returning a result. UTF-8 file input preserves a BOM and line endings until edited. Pasting or editing uses the browser's normalized line breaks. The viewer accepts files up to 1 MiB. The engine accepts up to 1 MiB of UTF-8 body, 100,000 lines, 1,024 sections, 256 code points per title and 4,096 passages. Split larger inputs manually. Empty documents, NUL and malformed Unicode are rejected.

## Connect an assistant manually

Only the optional **LXSectionArbor-Adapter.zip** needs Node.js 20+. Extract all files together. Configure a local **stdio** server in your client's settings. For clients using this format, replace the placeholder with the absolute path of the extracted `main.cjs`. Escape backslashes in JSON or use forward slashes.

```json
{
  "mcpServers": {
    "section-arbor": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>"]
    }
  }
}
```

From the source tree use `node adapter/main.cjs`, or `node main.cjs` from the adapter directory. Append `--lang zh-CN` for Chinese descriptions and errors. The protocol keys, text and paths stay unchanged. Use `--help` for instructions or `--split` to read a single JSON arguments object from stdin through EOF. No auto-configuration, arbitrary file reads, execution of document content or network access. Check how your assistant handles data before passing it private text.

To test stdio, send these UTF-8 JSON lines, waiting for the first reply before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"split_document","arguments":{"markdown":"# A\nOak\n## B\nFir","limit":16}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_passage","arguments":{"markdown":"# A\nOak\n## B\nFir","limit":16,"index":1}}}
```

Request 3 yields `result.structuredContent.count` 2 and `verified` true. Request 4 returns just the second `passage` with `path` ["A","B"], `text` "## B\nFir" and `range.chars` [8,16]. Clients can also parse `result.content[0].text`. Resend the input for each indexed read. No documents persist between calls. Maximum request line 6 MiB and result payload 8 MiB before the text mirror. Use indexed reads for large outputs. See [adapter notes](adapter/README.md).

## Source and checks

Extract **LXSectionArbor-Source.zip** and open the project directory. Run `node build.cjs` to regenerate the identical standalone HTML using only built-ins. Run `node --test tests/core.cjs tests/adapter.cjs`. Browser checks require separate test tools. See [test evidence](docs/testing.md) and [rights](RIGHTS.md). Keep older files separately when changing versions. This first version has no migration step.
