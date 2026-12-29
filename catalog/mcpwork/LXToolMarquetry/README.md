# LXToolMarquetry 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Convert grouped tool definitions into flat functions offline. Inspect renamed tools side by side, save a reversible map and trace a sample call back to its original name and position.

[简体中文](README.zh-CN.md) · [Adapter and input reference](adapter/README.md) · [Tests](docs/testing.md) · [MIT](LICENSE)

![Offline workbench with the synthetic atlas example](docs/preview.png)

## Start with one file

Double-click **LXToolMarquetry.html** in a current desktop Chrome or Edge browser. It runs from disk with no server, account or installation. English is the default. Switch to 简体中文 in the top bar.

1. Select row 02, then **Restore call**. See how `atlas__find_star_2` returns to `find star` while the dotted variant has its own entry. The arguments and call ID stay intact.
2. Choose **Convert**, select the source and target and use **Sample**, **Open** or paste JSON. Press **Convert** or Ctrl+Enter (⌘+Enter on Mac). Pick a row to see all its changes. Check any conversion notes.
3. **Export** saves the visible result. **Save map** saves a separate JSON file including the original definitions. Keep both files together. After reopening, **Load map** rebuilds the preview. Under **Restore definitions**, open the saved result and run the check to recover the original structure. Use **Restore call** for a single synthetic example in the target format.

## Compatibility and limits

- Accepts an MCP tools/list result, a JSON-RPC result envelope, or lists of Responses functions and nested namespaces or Chat function tools. The [reference](adapter/README.md) describes the exact subset. Select the source format explicitly. Every function needs an object schema.
- Direct conversions emit flat definitions. Restoring a hierarchy requires its own map. The map stores structural JSON, including source metadata, with no guarantee of original whitespace or key order. Treat maps as data from a trusted source. Consistency checks cannot authenticate a map.
- Names are case-sensitive. The maximum defaults to 64 characters and can be set from 8 to 64. The converter joins namespace segments with `__`, replaces runs of unsupported characters with `_`, shortens from the right and reserves room for collision suffixes such as `_2`. The assignment follows input order.
- JSON Schema contents pass through unchanged. The app neither validates all schema keywords nor checks arguments against them. No references are fetched. Provider-specific strict modes and supported keywords vary. Unsupported tool fields cause an error or an explicit warning. Review warnings before sharing output.
- Up to 128 functions, eight namespace levels, 256 UTF-16 units per name and 262,144 UTF-16 units of compact definition JSON. Use small synthetic examples. Split larger inputs and keep a separate map per batch.

## Privacy and files

The page reads files you select and writes downloads or clipboard content on request. It only tries to persist the language preference locally. If storage is blocked, switching still works for that session. Closing the page discards unsaved work. Maps contain source data. The offline converter has no model connection, tool execution, proxy, client configuration or background service.

- **LXToolMarquetry-Adapter.zip** provides the optional CLI and MCP stdio server. Extract it and run `node main.cjs --help` with Node.js 20 or later. No install step.
- **LXToolMarquetry-Source.zip** includes the sources and tests. Extract it, enter the versioned folder and run `node build.cjs` to reproduce the HTML using only built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs` for the logic and process checks. Browser testing needs separate development tools.
- **SHA256SUMS.txt** lists the three files. Verify downloads before use. Keep this version with its maps for later recovery. This is the initial release.

See [rights and attribution](RIGHTS.md).
