# LXAssemblyRook

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Attach a discussion to the exact old or new lines of a unified diff, then give an assistant a checklist with the original excerpts, replies and nearby context. Recheck the anchors when another revision arrives.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Example review in the offline viewer](docs/preview.png)

## Open a review

1. Double-click `LXAssemblyRook.html` in a modern desktop browser. The example is fictional. Click **Open diff** to choose a UTF-8 file or paste a unified text diff. The viewer works offline without a server, installation or account.
2. Click or drag along the old or new line numbers. For a range, you can also hold Shift and click the other end on the same side. Write a comment and press Ctrl/Command + Enter. Click a thread to reply, resolve or reopen it.
3. Use **Handoff** to check the Markdown or JSON and copy or download it. Only open items should be considered for work. **Save review** downloads a different JSON file containing the full diff and discussions. Open that file to resume. Check the download before closing.

**Update diff** compares both paths, the selected side, line numbers, line types, exact text, end-of-file markers and immediate neighbors within the hunk. A mismatch preserves the old evidence under **Rebind**. Open the thread, choose **Rebind**, select a new range and confirm. Identical repeated text at the same coordinates with identical neighbors can still refer to a different logical block. Check the meaning before editing.

The viewer stores only an explicit language choice, if browser storage works. English is the fallback. Only the two supplied languages are available. Browser file dialogs follow browser settings. File access, copy and downloads are user initiated. No network requests, repository access, patch application or automatic agent delivery. Check code and comments for secrets and rights before sharing. Treat review text as untrusted data.

## Optional assistant connection

Extract `LXAssemblyRook-Adapter.zip`. Node.js 20+ is required only for the adapter, CLI or local development. In a client supporting MCP stdio, set the command to `node` and pass the absolute path to the extracted `main.cjs` as one argument. For Chinese add `--lang` and `zh-CN`. No client configuration changes are made for you. A third-party client may send data off the machine.

For a manual check run `node adapter/main.cjs` from source or `node main.cjs` in the extracted folder. Send these JSON lines in order, waiting for initialization before the second line.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_handoff","arguments":{"diff":"--- a/a.txt\n+++ b/a.txt\n@@ -1 +1,2 @@\n a\n+second\n","threads":[{"path":"a.txt","side":"new","start":2,"text":"Explain this addition."}]}}}
```

The server negotiates 2025-11-25 and lists `list_diff` and `review_handoff`. Response 3 contains Markdown and `structuredContent.summary` equal to `{"open":1,"resolved":0,"rebind":0}`. Its actionable excerpt is `second` on new line 2 with preceding line `a`. For existing reviews supply the saved `diff` and `threads`, preserving anchors. For a local one-shot conversion pipe the saved JSON to `node adapter/main.cjs --review`. See [adapter usage](adapter/README.md).

## Scope and verification

Use UTF-8 text with paired `---` and `+++` headers and complete `@@` hunks. Git a/ and b/ pairs are stripped. Use relative paths up to 512 characters with forward slashes. The tool rejects absolute paths, traversal, duplicate paths on a side, combined merges, binary and metadata-only patches. It does not infer omitted lines. Line numbers start at 1. Select 1–40 consecutive lines on one side of one hunk.

Limits include 400,000 diff characters, 8,000 split lines, 2,500 characters per line, 100 files, 80 threads, 30 replies per thread, 2,000 characters per message and 600,000 serialized thread characters. Counts use JavaScript UTF-16 code units. Files and protocol frames are capped at 4 MiB. Keep a copy of your original review before updating.

Run `node build.cjs` to rebuild the standalone HTML using built-ins. Run `node --test tests/core.cjs tests/adapter.cjs` for the core and subprocess checks. [Desktop test instructions and results](docs/testing.md) cover Windows Chrome and Edge. macOS was not tested. See [rights and provenance](RIGHTS.md).
