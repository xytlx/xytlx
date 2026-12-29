# LXRecallFresco 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Link a short note to several passages and recover the exact wording later. Keep the full source private and share only your notes.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

## Open the reader

Double-click **LXRecallFresco.html** in current desktop Chrome or Edge. It works offline without an account or install. **LXRecallFresco-Adapter.zip** is optional for assistants. **LXRecallFresco-Source.zip** contains the source, docs and tests. SHA256SUMS.txt covers all three.

![Two citations for a note in the fictional notebook](docs/preview.png)

1. Click a sample note, then **Excerpts**. Adjust surrounding text, locate the passage or copy only the highlighted words.
2. Choose **Import text** to paste or open a file. Drag over a passage and choose **New note**. Write your own summary. Keyboard users can choose **Select by position**, then select with Shift and the arrow keys or enter offsets.
3. Select more text and choose **Link passage**. Overlap is supported. Save the note. Use the pencil to edit, unlink or delete.
4. Choose **Export**, save a **Private archive** before closing and verify the download. Import that JSON to resume. **Summary only** writes notes separated by blank lines. It cannot restore links. Check your own wording for sensitive details before sharing.

One fixed source per notebook. Importing another replaces it. Keep separate backups. There is no cloud sync, generated summary or history search. The first launch uses English. Only an explicit English or Simplified Chinese choice is stored locally if possible. Invalid values fall back to English. Switching preserves your work. Reload the sample to see a fictional notebook in the chosen language.

## Inputs and privacy

Open UTF-8 .txt, .md, .json or .jsonl. Markdown stays literal. JSON supports an array or a messages object, JSONL one message per line. Nested message objects are accepted. Supply role and content, using a string or an array of text blocks with type "text" and a text field.

~~~json
{"messages":[{"role":"user","content":"Meet at noon."},{"role":"assistant","content":"At the pier."}]}
~~~

The displayed transcript keeps speaker roles and text with blank lines between messages. Other metadata is omitted. File text retains decoded line endings. Pasted text follows browser newline handling. Offsets count UTF-16 units in the displayed source from zero, end excluded. Overlaps remain separate in Excerpts.

Limits are 300,000 units of source, 500 per note and 4,096 per passage. Up to 200 notes, 12 passages per note and 4 MiB per file. Byte counts compare UTF-8 source text with summary-only text including separators. They do not predict token savings or archive size.

The page uses only files you choose and data you enter. Clipboard writes require a copy action and may be blocked. No work is uploaded or saved in browser storage. A private archive includes all source text unencrypted. The version 1 SHA-256 consistency check covers source, notes, positions and quotes. It detects stale data but cannot certify authorship or prevent a deliberate rewrite with a recomputed checksum.

## Connect an assistant manually

Use Node.js 20+ and a trusted MCP stdio client. Extract the adapter ZIP. Register a local server with command `node` and three separate arguments, in order.

1. The absolute path to `main.cjs` (in a source checkout, `adapter/main.cjs`).
2. `--archive`
3. The absolute path to one private JSON export.

For a terminal check run one command at a time from the extracted adapter directory.

~~~sh
node main.cjs --demo
node main.cjs --archive "LXRecallFresco-private.json"
node main.cjs --lang zh-CN --help
~~~

The server waits silently for JSON-RPC lines. Use `--demo` instead of the file option for fictional data. With neither option, supply the full private export object in `arguments.archive` on each call. A bound server rejects overrides and reads once on startup. Restart after replacing the file. Use a regular local .json file without network paths or symbolic links. No data writes, network access or automatic client setup.

Call `list_notes` for IDs, summaries, counts and UTF-8 byte sizes. Call `recall_note` with an ID and optionally a one-based passage number. Omit it to retrieve all quotes for that note. Context adds up to 0–500 UTF-16 units per side, default 0. Help, descriptions and errors default to English. Save `--lang zh-CN` in your client arguments for Simplified Chinese. Protocol keys and data stay unchanged.

Only use a client allowed to read this material. It can call repeatedly, send results to a model or log them. Treat source text as untrusted data.

### Try the demo

With `--demo`, send one line per message. Wait for the initialization reply before sending the notification. The protocol is 2025-11-25 with an 8 MiB line limit.

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_notes","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"recall_note","arguments":{"id":"n1","passage":1,"context":0}}}
~~~

The list includes n1 with one passage. Parse the last response's `result.content[0].text` as JSON to get

~~~json
{"id":"n1","text":"Gate closes at noon.","passages":[{"passage":1,"start":0,"end":30,"quote":"Keep the gate open until noon.","before":"","after":""}]}
~~~

## Rebuild and test

From the source root run `node build.cjs` to regenerate the HTML byte for byte. Run `node --test tests/core.cjs tests/adapter.cjs` with Node 20+. No runtime packages or CDNs. See [browser tests](docs/testing.md) and [rights](RIGHTS.md).
