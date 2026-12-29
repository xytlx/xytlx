# LXIndentLark

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Paste a code block into a different indentation style without losing its nested structure. Pick a reference line, check the result in context and copy just the adjusted snippet.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

![A four-space Python snippet matched to a two-space loop](docs/preview.png)

## Open the offline app

Double-click **LXIndentLark.html** in a current desktop browser. No server or runtime installation is needed. Try the labeled examples or choose **Start fresh**.

1. Paste surrounding code in **Target code** or use its folder button to open UTF-8 text. Click the line that should follow the inserted code or enter its number in **Match line**.
2. Paste into **New snippet**. The blue rows in **In context** show what would be inserted. Switch to **Snippet only** to check the exact block. Dots and arrows mark leading spaces and tabs. They are display aids.
3. Use **Copy snippet**. If the clipboard is blocked, the app selects the result for manual copying. The download button saves only the result as `snippet.txt`. No original file is overwritten.

**Auto** follows the anchor. Choose a number on the ruler to set the absolute level. **Indent settings** changes step sizes and output style. If a blank target or mixed indentation gives an uncertain result, check those controls. An empty target with no overrides starts at the top level. The preview never changes your editor or its paste settings.

### Privacy and limits

The page works locally and makes no network requests. It reads only the files you select, up to 256 KiB each, and writes to the clipboard or downloads on request. Only an explicit language selection is stored locally when allowed. English is the initial and fallback language. Switching to 简体中文 keeps your work. Save any result before reloading or closing the tab.

Only leading spaces and tabs on nonblank lines are changed. Line separators, trailing spaces and whitespace-only lines are preserved by the core. Browsers, clipboard software and editing can normalize newlines. For exact mixed endings, open an unedited UTF-8 file and use the download button, or use the adapter. Output contains no automatic extra newline.

Mixed source indentation, fractional levels, empty snippets and likely multiline literals can block a conversion. Isolate the code or correct the source step. Detection is heuristic and can both miss literals and flag safe text. Review strings, comments, alignment, indentation-sensitive syntax and your editor’s own paste formatting. The app never runs or validates the code.

## Connect an assistant manually

Use Node.js 20 or later. Extract the entire adapter ZIP into one folder. Configure a local **stdio** server in a compatible client with command `node` and the absolute path to the extracted `main.cjs` as its first argument. From source the equivalent is `node adapter/main.cjs`. No installation, keys, network or automatic configuration is required. A client using the following configuration shape needs its own path substituted. Forward slashes also work in Windows paths.

~~~json
{"mcpServers":{"LXIndentLark":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
~~~

Start the server from that client. Check that `match_indent` appears and provide the target and snippet as strings. To use Simplified Chinese for tool descriptions, warnings and errors, append `"--lang","zh-CN"` to the argument list. English is the default and fallback. This is independent of the browser preference. Keys, identifiers and supplied text stay unchanged. Review which data your assistant may send to its own provider.

### Test the connection

To test without a client, run `node main.cjs` inside the extracted folder. The server waits quietly for UTF-8 JSON-RPC messages. Send each line separately, waiting for initialization to return before the notification. Stop by closing stdin. Version 2025-11-25 is the supported negotiation result. The server also answers `ping`.

~~~json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"match_indent","arguments":{"target":"a\n  b","line":2,"snippet":"if ok:\n    go()"}}}
~~~

The last reply includes this value in `result.structuredContent` and a serialized copy in the first text content item. Only the first line changes because the second already has four spaces.

~~~json
{"code":"  if ok:\n    go()","analysis":{"line":2,"anchorLine":2,"level":1,"changed":1,"source":{"style":"spaces","step":4,"base":0},"target":{"style":"spaces","step":2,"mixed":false,"inferredStep":2}},"warnings":[],"protected":false}
~~~

### Input and output

- `target` and `snippet` are required strings. `line` starts at 1 and defaults to 1. The anchor is the line you would paste before. A blank line borrows indentation from an earlier nonempty line, then a later one. Spaces or tabs on a blank line form an explicit anchor.
- Optional `style` is `spaces` or `tabs`. Set `level` to 0–32 for an absolute base. `step` and `sourceStep` are target and source spaces per level, each 1–8. One tab is one level. Omit options to infer them.
- The tool removes the common margin of nonblank snippet lines and maps whole relative levels. It estimates space widths from gaps between observed margins. Alignments and skipped levels can mislead it. If necessary, specify both steps and the absolute level.
- Inspect `warnings`, `protected` and `analysis` before using `code`. A protected result contains the input unchanged. Ambiguous targets may still yield a suggestion. Errors in tool input return `isError`. No file paths, project access, code execution, network calls or writes are supported.
- Each input allows 65,536 UTF-16 units, 2,000 lines and 1,024 indentation characters per line. The output limit is 262,144 UTF-16 units. Each wire request is limited to 1 MiB. NUL and invalid Unicode are rejected.

### One-shot CLI

Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. With `--match`, supply the arguments object on stdin and close stdin. Output is one JSON object. In PowerShell, from the extracted adapter directory, try

~~~powershell
'{"target":"a\n  b","line":2,"snippet":"if ok:\n    go()"}' | node main.cjs --match
~~~

To remove, stop the client’s server entry, remove that entry and discard the extracted folder. No background service is installed.

## Build and verify

For version 0.1.1 use `LXIndentLark.html` for daily work, `LXIndentLark-Adapter.zip` for clients, and `LXIndentLark-Source.zip` to inspect or rebuild. Compare file hashes with `SHA256SUMS.txt`. From the source root, run

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
~~~

The deterministic build inlines local assets and the exact adapter core using Node built-ins. Browser checks require a separately available Playwright and desktop browsers. See [testing](docs/testing.md) and [rights](RIGHTS.md). To roll back a local replacement, use the earlier file and point the client back to its previous adapter folder.
