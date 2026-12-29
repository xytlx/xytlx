# LXMergeKestrel 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare both sides of a conflicted file with the base when available. Resolve blocks, edit the result and download a clean copy without opening a repository.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT license](LICENSE)

## Start with the offline workbench

1. Double-click **LXMergeKestrel.html** in a current desktop Chrome or Edge browser. No installation or network is needed. Try the three numbered blocks in the sample or click **Open file** to choose a UTF-8 file. **Paste text** normalizes newlines to LF.
2. The panels show ours, base and theirs. A missing base is explicitly marked. Original line numbers and +/− signs indicate changes. Use the numbered buttons or Alt + Left/Right to switch blocks. Alignment is a visual aid and falls back to line order above 200,000 compared line pairs per side.
3. Pick a side or choose both in the indicated order. The editor initially shows ours as a suggestion. To write a custom result, type below and click **Apply edit** or press Ctrl + Enter. Unapplied drafts block export. Undo discards the current draft first, then reverses up to 100 decisions.
4. **Save choices** downloads JSON containing source identity, decisions and manual text. To resume, reopen the identical source and select **Load choices**. Apply or discard drafts first. Keep the original and any sensitive edits private.
5. After all blocks are resolved, click **Preview file** and **Export result**. Look in browser downloads for a new `.merged.txt` copy. Check it before replacing anything yourself. The page never overwrites the source or runs Git.

Only an explicit English or 简体中文 preference is saved locally. English is the first-run fallback, including when storage is unavailable or invalid. The page uses browser file selection, downloads and optional local storage. Closing the page clears unsaved work.

![Three-way comparison with the sample](docs/preview.png)

## CLI and MCP

Use Node.js 20 or later. Extract **LXMergeKestrel-Adapter.zip** into an empty folder and keep all files together. Open a terminal there and run `node main.cjs --help`. In the source tree use `node adapter/main.cjs`. No packages, credentials or repository access are needed.

- **CLI** — `node main.cjs inspect` reads one marked UTF-8 file from standard input until EOF. It prints JSON with `version`, `sourceId` and `blocks`. `node main.cjs merge` accepts one JSON object on stdin with the original `text`, returned `version`, `sourceId` and `choices`. It emits raw merged text, with diagnostics on stderr and a nonzero exit on failure. Paths are never accepted as input.
- **MCP** — In a client supporting local stdio servers, add a server named `merge-kestrel`. Set the command to `node` and the first argument to the absolute path of the extracted `main.cjs`. Restart the connection and check that both tools appear. For clients with an `mcpServers` section, replace the placeholder below and escape backslashes in JSON. Remove this entry and close the process to disconnect.
- **Language** — append `--lang zh-CN` for Chinese help, descriptions and errors. English is the default. Identifiers, protocol fields and text stay unchanged. No settings are written.
- **Privacy** — the adapter processes only supplied text and writes no files. The client may relay input or output to a remote model or retain logs. Check its settings before sharing code.

```json
{
  "mcpServers": {
    "merge-kestrel": {
      "command": "node",
      "args": ["<absolute path to main.cjs>", "--lang", "en"]
    }
  }
}
```

### Verify the connection

Start `node main.cjs`. It waits silently. Send each line below as one JSON message, in order. In a configured client, call the two tools using the corresponding `arguments` objects after its normal handshake.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"merge_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n","version":1,"sourceId":"5cb4af68b0d5deba45b00434f536976dc957a555a27ab88047d922a6467f07b3","choices":[{"id":1,"choice":"theirs"}]}}}
```

Request 3 returns block 1 with `ours` equal to `"red\n"`, `base` equal to `null` and `theirs` equal to `"blue\n"`. The JSON inside `result.content[0].text` for request 4 is `{"text":"blue\n"}`. For a CLI check, pass only the last request's `arguments` object to `node main.cjs merge` on stdin. It emits blue followed by LF.

Use one choice per block. Choose `ours`, `theirs`, `ours-first`, `theirs-first` or `manual`. Only manual choices take a `text` field, for example `{"id":1,"choice":"manual","text":"violet"}`. Empty manual text deletes the block. The ordered options concatenate whole sections without deduplication. You can add the exact original `text` to a complete choices JSON from the browser. Reinspect after any change, even a BOM or newline. The SHA-256 digest checks source identity only.

The stdio protocol supports 2025-11-25, one UTF-8 JSON-RPC object per line up to 8 MiB. Clients offering a different version receive the supported version. Check for JSON-RPC errors or `isError: true` before using a result. A bad frame can be followed by a corrected request.

## Text rules and limits

- UTF-8 only. File input preserves the BOM, untouched segments and selected line endings. If the closing marker ends at EOF without a newline, the final terminator of a nonempty replacement is removed. Manual lines use the opening marker's line ending and gain a terminator if needed. Removing a block leaves adjacent text intact, including its existing line endings.
- Recognizes column-one merge, diff3 and zdiff3 markers of matching width 3–128. Labels follow whitespace. Use an unlabeled separator. Marker-like lines are reserved. Nested, unclosed or inconsistent blocks, NULs, invalid UTF-8, unresolved decisions and stale choices stop the operation.
- At most 524,288 UTF-16 units of source and the same total for manual edits, 30,000 source lines, 8,192 units per source line, 500 blocks and a maximum difference of 2,000 between each pair of opening and closing line numbers. No binary or repository-level resolution. Check the merged text before using it.

## Source

Extract **LXMergeKestrel-Source.zip**. From its project folder, `node build.cjs` rebuilds the standalone HTML using built-in modules. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. See [desktop replay instructions](docs/testing.md) for optional test tooling. Use SHA256SUMS.txt to compare downloads. This is the initial release. To revert, retain your original and discard the generated copies.
