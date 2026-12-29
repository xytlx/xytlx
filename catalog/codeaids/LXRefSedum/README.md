# LXRefSedum 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Expand YAML anchors, aliases and merge keys offline. Trace an inherited setting back to its source line and inspect the values it replaced before handing the file to another reader.

[简体中文](README.zh-CN.md) · [Tests](docs/testing.md) · [Rights](RIGHTS.md)

## Open the desktop workspace

1. Double-click **LXRefSedum.html** in a modern desktop browser. The example is already expanded. The selected timeout comes from line 8. Open **Masked values** to see the alternative on line 3.
2. Choose **Open YAML** or paste over the example. Select **Expand YAML** or press Ctrl+Enter. Correct any reported line and expand again.
3. Pick a row or use the arrow keys. Click a line in **Field origin** to follow a definition or reference. **Inherited** and **Overrides** filter the view. **Save YAML**, **Copy** and **Trace JSON** always include the full result. The latter downloads rows and statistics separately.

The page reads only files you select. Clipboard writing requires a click and browser permission. Use Save YAML if copying is unavailable. The original is untouched. Save before closing. English is the default. The page remembers only an explicit English or Simplified Chinese selection when local storage works. Invalid settings fall back to English.

![Sample with the selected timeout linked to its origin](docs/preview.png)

## Terminal and assistant setup

Use **Node.js 20+** for these two modes only. Extract all of `LXRefSedum-Adapter.zip` into one folder. Open a terminal there. In the source tree use the `adapter` folder. No install step, packages or listener ports are needed.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
```

For CLI use, pipe UTF-8 text to `node main.cjs --expand` for YAML or `node main.cjs --json` for the full result. Both consume stdin through EOF. Errors go to stderr with a nonzero exit code. Use UTF-8 pipes and redirection. A reproducible PowerShell example is below.

```powershell
@"
base: &b
  port: 443
web:
  <<: *b
"@ | node main.cjs --expand
```

For MCP, create a local **stdio** server in your client. Enter `node` as the command and the absolute path to the extracted `main.cjs` as the first argument. From the source root the equivalent command is `node adapter/main.cjs`. The service waits silently for protocol messages. Add `--lang zh-CN` to localize help, tool descriptions and errors. English is the default and fallback. Parameters and returned data stay unchanged. Preferences come from startup arguments, with no settings files written.

For clients using the following configuration format, replace the example path with yours. Use forward slashes on Windows. Save, reconnect and look for `expand_yaml`. Provide the YAML text itself. The service never opens a path from a request.

```json
{
  "mcpServers": {
    "refsedum": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--lang", "en"]
    }
  }
}
```

For a manual protocol check, run `node main.cjs` and send these lines, waiting for the initialization response before the notification. End the session with EOF or Ctrl+C. Stdio uses MCP 2025-11-25, one UTF-8 JSON-RPC message per line, at most 512 KiB per input frame.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"expand_yaml","arguments":{"yaml":"base: &b\n  port: 443\nweb:\n  <<: *b"}}}
```

Request 3 returns `structuredContent.yaml` containing the following text. The last row has path `/web/port`, source line 2, output line 4 and a merge on line 4 using anchor `b` defined on line 1.

```yaml
base:
  port: 443
web:
  port: 443
```

`content[0].text` contains the same result as JSON. A YAML error returns `isError: true` and JSON with `line`, `code` and `message` in the text block. Protocol and argument errors use JSON-RPC errors. The next valid message can run in the same session.

## Reading the result

`yaml` is a fresh document. `rows` records one entry per output line. `path` uses JSON Pointer escaping and zero-based list indices. `sourceLine` and `outputLine` are one-based. `value` is the rendered scalar token including any quotes, or JSON null for a block header. The string `null` represents a YAML null token. `via` runs from the use site toward the definition. Each hop records its kind, anchor, anchorLine and reference line. `shadowed` contains competing rows. If a whole subtree lost, its descendants appear on the winning parent row. `stats` counts anchors, aliases, merges, inherited rows and rows with masked values.

- Use a single block map or sequence starting at column one. Use spaces, nonempty string keys up to 256 UTF-16 units and one-line values. Compact list mappings and indentless list values work. Empty `{}` and `[]` are allowed. Only the merge list supports nonempty flow notation.
- Anchor names use 1–80 ASCII letters, digits, dots, underscores or hyphens. Use unique keys and names. Aliases must point backward. Merge a map alias or a block or inline list of map aliases. In `<<: [*a, *b]`, a wins over b. Local fields always win. Replacement is shallow. Quoted `"<<"` is a literal key.
- Double quotes use JSON escapes. Double apostrophes inside single quotes represent one apostrophe. Quoted strings remain strings. Plain true, false, null (lowercase, initial capital or uppercase), ~, empty values and decimal numbers receive core scalar treatment. Numeric spelling, including 0o octal and 0x hexadecimal, is retained. Other accepted plain text, including yes and dates, becomes quoted text. Quote IDs, dates and ambiguous numbers in the input. Check numeric resolution in your target reader.
- Comments, anchor names and formatting disappear from the expanded text. Source fields defining anchors remain. No custom tags, directives, multi-document streams, general flow syntax, multiline scalars, cycles, duplicate anchors or forward references. Unsupported forms can require rewriting. This subset does not validate a deployment template or change a target service.
- UTF-8 input and expanded text each have a 64 KiB limit. Further ceilings include 2,048 input tokens and output rows, 32 levels or reference hops, 16,000 work units and a 1,000,000-unit serialized trace budget, including masked branches. Split large inputs. A compact mapping in a list uses two tokens.
- No network, configuration writes, file lookups from input or external runtime libraries. A connected client can transmit data under its own policy. Expanded files and traces may contain secrets, even discarded ones. Review them before sharing.

## Build and verify

From the extracted source folder, run `node build.cjs` to regenerate the root HTML from the shared core, web sources and original icon. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. [Browser checks](docs/testing.md) use optional test tools only. This first release has no migration step. Close the page or remove the client entry to stop using it. Keep your input as the rollback copy.

MIT © 2026 xytlx.
