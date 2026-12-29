# LXEscapeKyanite

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find the exact characters a tool would receive from JSON. Compare the original spelling with one decoding pass and your intended text, then review one possible extra escape at a time.

[简体中文](README.zh-CN.md) · 0.1.1 · MIT

![The offline inspector comparing a literal backslash with a newline](docs/preview.png)

## Inspect a value offline

1. Double-click **LXEscapeKyanite.html** in a current desktop browser with JavaScript enabled. Start with the labeled example or select the JSON input, replace its contents and pick a string value.
2. Enter **Expected** as plain text. Press Enter for an actual newline. To compare against an empty string, type a character and delete it. The first difference is selected automatically. Use Alt + Home to return to it, or Alt + Left and Right to step through changes. Pick a ruler column, then use the Source button to select the original span.
3. If a literal escape was unintended, choose its occurrence, **Review fix** and **Apply once**. Confirm each separately. Leave paths and intended backslashes alone. **Undo** restores the prior JSON. **Export JSON** downloads the current document as `arguments.json`.

The map labels spaces as SP, line feeds as LF and missing characters with a dash. Lines and code-point columns start at 1. Spans use UTF-16 offsets from 0, excluding the end. A paired surrogate escape occupies 12 source units and one decoded column. The comparison does not combine graphemes or normalize similar text.

Only the selected spelling is replaced. Other fields, number spellings and spacing in the editor are preserved. Browser text areas normalize pasted line endings to LF. The last 64 fixes are undoable until a manual JSON edit. Such edits reset comparisons. Export before closing or replacing work. The browser remembers only an explicit English or Simplified Chinese preference when storage is available. First use and invalid preferences select English.

## Optional assistant connection

The standalone page needs no Node.js, account, network or special permissions. The separate read-only adapter needs **Node.js 20+**. Extract **LXEscapeKyanite-Adapter.zip** in full. In a local MCP client, select stdio, set the command to `node`, then supply the absolute path to the extracted `main.cjs` as one argument. Append `--lang` and `zh-CN` to localize tool descriptions and diagnostics. Protocol names and user data stay unchanged. No automatic client configuration.

From source, run `node adapter/main.cjs` or run `node main.cjs` from the adapter folder. The process waits silently for requests. For a one-shot CLI report, feed this single object to `node main.cjs --inspect` via stdin and close the stream. The same object is the arguments payload for `inspect_arguments`.

```json
{"source":"{\"msg\":\"A\\\\nB\"}","expected":"A\nB"}
```

The selected path is `/msg`. First difference at line 1, column 2 of the decoded text, U+005C versus U+000A. The raw backslash span is [9, 11) and the full candidate spans [9, 12). The service returns suggestions only. See the [adapter guide](adapter/README.md) for a complete handshake, request and response fields.

## Boundaries

- Paste or pass text explicitly. No execution, automatic interception, filesystem traversal, telemetry, remote fonts or external runtime libraries. An assistant client may forward or store content under its own policy. Use redacted samples.
- A wrong but valid code point needs a reference to detect. The tool cannot recover missing input or repair upstream generation. Keys identify paths. Only string values can be selected.
- Each input supports 32,768 UTF-16 units, up to 512 string values, nesting depth 40 and pointers up to 2,048 units. Duplicate keys and lone surrogates are rejected. The map shows up to 100 columns at a time. Use arrow keys, Home and End to navigate. Above 250,000 alignment cells the unmatched middle is compared by position. The first discrepancy remains anchored to the common prefix.

## From source

Extract **LXEscapeKyanite-Source.zip**. Run `node build.cjs` in the project folder to rebuild the standalone HTML from web files, the icon and the shared adapter core. No dependency installation is needed. Run `node --test tests/core.cjs tests/adapter.cjs` for the parser and protocol checks. See [testing](docs/testing.md) for desktop browser verification and [rights](RIGHTS.md) for scope.
