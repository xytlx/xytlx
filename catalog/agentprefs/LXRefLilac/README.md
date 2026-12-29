# LXRefLilac

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Combine shared assistant rules into one Markdown document and trace each output line back to its source. A broken link or circular include stops the merge and identifies the responsible lines.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Offline workspace with linked source and merged lines](docs/preview.png)

## Open the workspace

Double-click **LXRefLilac.html** in a current desktop Edge or Chrome browser. There is no installation or server for this mode.

1. Click any highlighted include in the sample, then a merged line to see its source. **Load sample** restores this example.
2. Use **Import files** and select your UTF-8 files together. An untouched sample is replaced. Subsequent selections add files without overwriting existing names. Choose the **Entry file**. The initial choice is AGENTS.md when available, otherwise the first name.
3. Select **Edit** and put `!include "shared.md"` on its own line. You can also use **Insert include**. Choose **Done** and follow the preview. Use **Export Markdown** for `merged.md` or **Export map** for `source-map.json`.

File pickers supply base names. Use the folder button beside the current file to assign a path like `team/shared.md` inside the workspace. Rename only changes the mapping key. Adjust the references yourself. Use **+** to create files, or **Clear** to start fresh. Edits affect this session only. **Save workspace** downloads `workspace.json` with all texts, entry and policy. Reopen it with **Import files**. Keep that file private if the rules are private.

## Include rules

The syntax is specific to LXRefLilac. It does not add native include support to an assistant. There is no automatic discovery, directory inheritance, semantic conflict resolution or synchronization.

- Use lowercase `!include`, whitespace and one double-quoted path. Up to three leading spaces and trailing spaces or tabs are allowed. A line starting with this directive but malformed stops the merge. Inline examples, four-space indents and top-level code fences of at least three backticks or tildes stay literal. Fences close with the same character and at least the opening length. An unclosed fence protects through the end of its own file. This line parser does not implement the full Markdown grammar.
- Paths are relative to the including file, case-sensitive and separated with `/`. References can use `.` and `..` within the virtual root. Bundle keys must be canonical. Use letters, marks, numbers, internal spaces, dots, parentheses, `_` or `-` and a .md, .markdown or .txt suffix. Maximum path length is 240 UTF-16 units. URLs, machine paths, root escapes, unsafe names and keys colliding after NFC and lowercasing are rejected.
- Expansion is depth first in document order. **Include once** (`once`) skips later visits. **Include every time** (`repeat`) keeps them. **Stop on repeat** (`error`) rejects them. Active cycles always fail. Only reachable directives are evaluated. Validate the content yourself before passing it to an assistant.
- UTF-8 text is normalized to LF without a leading BOM. Each included file contributes its logical lines. A nonempty expansion takes the final newline convention from the entry. Empty files contribute zero lines. The preview simplifies headings and bullets while export keeps the original Markdown syntax.
- Limits are 80 files, 128 KiB each, 512 KiB total, 512 KiB merged, 10,000 lines per file or output, 32 active levels including the entry and 2,048 visited directives including skips. The first error stops export. Fix it and check again.

The map records the entry, policy, line count, ranges and include edges. Each range pairs inclusive 1-based `source` and `output` lines and names a file. Its `via` is 0 for the entry or the edge ID that introduced it. Each edge identifies `from`, `line`, `to`, `status` and a `parent` edge. This distinguishes multiple visits to one file.

## Connect a local assistant

Use the optional **LXRefLilac-Adapter.zip** only for a client that supports local MCP stdio. Extract it completely. Install Node.js 20+ separately if needed. In the client’s manual server settings choose stdio, set the command to `node` and pass the absolute path to the extracted `main.cjs` as a single argument. Optionally append `--lang` and `zh-CN` as separate arguments. In the source tree start with `node adapter/main.cjs`. In the extracted adapter directory choose one command.

```sh
node main.cjs
node main.cjs --lang zh-CN
node main.cjs --help
```

The service waits for one UTF-8 JSON-RPC message per line. It negotiates MCP 2025-11-25. Send each line below separately, waiting for the initialization reply before the notification. Client integrations normally handle the handshake.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"resolve_includes","arguments":{"entry":"main.md","files":{"main.md":"# Guide\n!include \"base.md\"\nEnd","base.md":"Review changes."},"policy":"once"}}}
```

Reply 3 contains `result.structuredContent.markdown` equal to `"# Guide\nReview changes.\nEnd"`. The second range maps output line 2 to `base.md` line 1. A bad link returns `isError` and an error target plus a file and line trace. See the [adapter guide](adapter/README.md).

## Privacy and testing

The page reads only chosen files, writes downloads only on request and uses the clipboard only on Copy. It stores only the explicit language choice where local storage is available. English is the default and fallback. Switching between English and Simplified Chinese changes controls, never input or output. The service accepts only supplied data and never reads a path, writes user files, executes instructions or uses the network. An external MCP client may share data under its own settings. Only supply authorized files.

From the extracted source folder run `node build.cjs` to rebuild the HTML using built-in Node modules. Run `node --test tests/core.cjs tests/adapter.cjs` for the resolver and real stdio tests. [Test evidence and browser checks](docs/testing.md) cover Windows desktop. macOS has not been tested. [Rights and compatibility](RIGHTS.md).
