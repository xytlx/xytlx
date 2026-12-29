# LXDraftBranchlet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Rewrite any earlier question without losing the original conversation. Compare two routes turn by turn, continue either with your own drafts, then export just one route or save the whole tree for later.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [MIT](LICENSE)

## Open the app

Double-click **LXDraftBranchlet.html** in a current desktop browser. No account, server, installation or network access is needed. The fictional example is ready to edit.

1. Click a message on the branch map or choose **Rewrite** next to a turn. Change the text and choose **Create branch**. The original route stays available. Your new draft becomes endpoint B.
2. Choose **Continue** to add a child. Both user and assistant drafts are written by you. Nothing is sent or generated. Use the two menus or click a map node to set endpoints A and B. **Show shared** reveals common ancestors. Highlights compare corresponding turns by depth. Large changes may mark the full turn.
3. Choose **Export → Whole tree** before closing. Check that the download completed. Choose **Import JSON** to reopen it. Single-path downloads contain only the selected message and its ancestors, including draft markers.

![The example conversation in LXDraftBranchlet](docs/preview.png)

## Work with your own data

Use **New** to start from one question. Or use **Import JSON** to select a UTF-8 file or paste a single text conversation. Try this example.

```json
{"title":"Tea break","messages":[{"role":"user","content":"Tea?"},{"role":"assistant","content":"Which kind?"},{"role":"user","content":"Black."}]}
```

- The page accepts a messages array by itself, an object containing it, one parent-linked mapping, or a saved tree. For a mapping, each key identifies a node with a parent and a message. The root parent is null. A null root message and explicitly hidden, empty system placeholders are bypassed after validating links. Supply author.role and content.parts with text, or role and content. Text parts are joined with line breaks. If children are present they must match parent links.
- A saved tree has nodes with id, parent, role, content and draft plus the selected left and right IDs. Alternative first messages have null parents. Linear messages can omit IDs. IDs allow 1–128 ASCII letters, digits, underscore, tilde, colon, dot or hyphen and cannot start with a dot. Supported roles are user, assistant, system, developer, tool and function. Extra metadata is omitted. Keep the source file.
- Limits are 4 MiB per input, 64 nested containers, 1 MiB per normalized tree, 1,000 messages, 32,000 UTF-16 units per message and 240 for a title. Import a single conversation, without attachments, images or an account archive. Invalid structures, duplicate keys or IDs, orphans, loops and empty messages are rejected.
- The app reads only chosen files and pasted content. It never edits the source, contacts a model, reads another app's history or configures a client. Working data lives in this tab. Exports are plain JSON and may contain sensitive text. Check the file before sharing and retain a whole-tree backup.
- English is the default. Choosing English or 简体中文 stores only that choice in browser storage where available. When blocked, the choice lasts for the tab. Existing content keeps its language. Reload the example explicitly for a localized example.

## Optional local assistant connection

The separate **LXDraftBranchlet-Adapter.zip** requires Node.js 20+ and no other packages. Extract it, keep the files together and run `node main.cjs --help`. In the source folder use `node adapter/main.cjs` for the server.

In an MCP client add a stdio server manually. Set command to `node` and pass the absolute path of the extracted `main.cjs` as one argument. Optionally append `--lang` and `zh-CN` as separate arguments. The server waits silently for MCP 2025-11-25 messages. It holds no session graph and cannot access the page. Pass the graph explicitly on each call. A client may log or transmit data separately.

Send these lines to standard input in order, waiting for initialization before sending the notification. Keep each message on a single line.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"example","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_branch","arguments":{"graph":{"messages":[{"id":"a","role":"user","content":"Tea?"},{"id":"b","role":"assistant","content":"Which kind?"},{"id":"c","role":"user","content":"Black."}]},"nodeId":"c","mode":"rewrite","content":"Green."}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"extract_path","arguments":{"graph":{"nodes":[{"id":"a","parent":null,"role":"user","content":"Tea?"},{"id":"b","parent":"a","role":"assistant","content":"Which kind?"},{"id":"c","parent":"b","role":"user","content":"Black."},{"id":"m4","parent":"b","role":"user","content":"Green.","draft":true}]},"nodeId":"m4"}}}
```

Expect replies 1, 2, 3 and 4. In reply 3, `result.structuredContent` is a tree with original c intact and draft m4 under b. In reply 4, `result.structuredContent.messages` has IDs a, b, m4. For the next call, reuse the returned tree as graph. Use mode `continue` to append instead of rewriting. See [adapter instructions](adapter/README.md) for the standalone command line.

## Source and verification

**LXDraftBranchlet-Source.zip** contains source, browser page and tests. In its top directory, run `node build.cjs` to rebuild the same HTML using built-ins, then `node --test tests/core.cjs tests/adapter.cjs`. Browser checks require external Playwright and a desktop browser. [Test details](docs/testing.md) include the commands and coverage limits.

Version 0.1.1 is the first release candidate. Keep your originals and exported files when changing versions. You can remove the adapter entry from your client and delete the standalone files to stop using it. [Rights and compatibility](RIGHTS.md).
