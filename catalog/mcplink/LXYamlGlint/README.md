# LXYamlGlint

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Convert a small configuration between YAML and JSON offline. See where a quoted identifier stays text, which comments will be lost and which line needs fixing. Every successful conversion is read back and checked for equal data and types.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [License](LICENSE)

![Sample YAML input and verified JSON output](docs/preview.png)

## Start with the browser

Double-click **LXYamlGlint.html** in a recent desktop browser with JavaScript enabled. The file is self-contained. No terminal, server, account or installation is required.

1. Select YAML or JSON above the input, then replace the example. **Open file** also accepts a UTF-8 file and selects the format for .yaml, .yml or .json.
2. Inspect **Type map** or **Notes**. Select a row to jump to the source. Fix an error there to resume conversion.
3. **Copy** or **Save** the output. If clipboard access is denied, copy the selected text manually. The center arrows use the output as fresh input. Clearing, swapping or loading over your work asks for confirmation. **Restore input** recovers the last replaced text until the next edit or replacement.

English is the default. Only an explicit English or Simplified Chinese preference is saved in local browser storage. If storage is blocked the switch works in the current tab. Documents stay in memory. Save your work before closing or refreshing. The app reads only files you select, requests clipboard writing only on Copy and uses browser downloads on Save. It has no network or analytics code.

## Optional local assistant connection

Extract **LXYamlGlint-Adapter.zip** and keep its files together. Node.js 20+ is required only for this adapter, the CLI and development. In an MCP client add a local stdio server manually. Set the command to `node` and use the absolute path of the extracted `main.cjs` as the first argument. For Simplified Chinese append `--lang` and `zh-CN` as two more arguments. The service writes no client preferences. A client may forward data to a remote model. Remove secrets before sharing input.

From source run `node adapter/main.cjs`, or `node main.cjs` inside the extracted adapter folder. Waiting for input is normal. Send these UTF-8 JSON-RPC messages in order, one line each, with a final newline.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"convert_config","arguments":{"from":"yaml","text":"id: \"007\"\nenabled: false # test"}}}
```

The last reply includes `result.structuredContent.verified` equal to `true`, a text field `output` representing `{"id":"007","enabled":false}`, the paths `$.id` (string) and `$.enabled` (boolean), and warnings for quotes and comment loss. Check warnings before consuming output. The same report is available as JSON in `content[0].text`. Change `from` to `json` and provide JSON text for the reverse direction.

For one-shot CLI use, pipe a document to `node adapter/main.cjs --from yaml` or `--from json`. The CLI returns a JSON report on standard output, with diagnostics on standard error for invalid input. See [adapter details](adapter/README.md) for framing, error handling and help. The service accepts text only. It does not fetch URLs, open document paths, execute configuration values or configure the host.

## Data contract

- Supply one document. Use aligned spaces from column one for YAML mappings and dash lists, including objects inside lists. Indent children further. Write `null` explicitly. Use one-line strict JSON for inline arrays or objects. JSON input itself can span lines.
- Plain keys begin with a letter or underscore and continue with letters, combining marks, numbers, underscores, dots or hyphens. Quote other string keys. Plain text, doubled apostrophes in single quotes and JSON escapes in double quotes are supported. Use `|` and `>` with optional `+` or `-` for multiline text, without indentation indicators.
- Use lowercase `true`, `false` and `null`, or JSON decimal numbers. Quote strings resembling dates, legacy boolean spellings, numeric prefixes or leading zeros. Unsupported or ambiguous plain forms are rejected. No tags, anchors, aliases, directives, tabs in YAML, document markers, duplicate keys, `<<`, `__proto__`, `prototype` or `constructor` keys.
- Numbers use JavaScript binary64. The tool rejects negative zero, nonfinite values, magnitudes above 9,007,199,254,740,991 and decimal spellings whose significant value changes when reprinted. This does not provide arbitrary precision arithmetic. Use quoted text for exact identifiers and significant trailing zeros.
- Output normalizes formatting, quotes, block notation, line endings, some number spellings and possibly key order. YAML comments are reported before export. Keep the source. The read-back check compares parsed data within this subset and cannot certify an external application's schema.
- Both input and output are limited to 65,536 UTF-16 units. The root is level zero. Limits are 32 levels below it, 2,000 nodes, 2,000 notes, 1,024 UTF-16 units per path and 131,072 across paths. Locations use one-based lines and UTF-16 columns. MCP frames allow 512 KiB before LF.

## Source and tests

Extract **LXYamlGlint-Source.zip**. In its project folder, `node build.cjs` rebuilds the standalone HTML with Node built-ins. Run `node --test tests/core.cjs tests/adapter.cjs`. For browser tests, see [testing](docs/testing.md). **SHA256SUMS.txt** covers the standalone page and both archives. Version 0.1.1 uses the [MIT license](LICENSE). See [rights and compatibility](RIGHTS.md).
