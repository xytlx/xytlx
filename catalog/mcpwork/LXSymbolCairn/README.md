# LXSymbolCairn

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Browse a selected editor symbol snapshot, distinguish same-named definitions and give a local MCP client read-only lookups without sharing source text. [简体中文](README.zh-CN.md)

![The Orbit Kit example in the offline explorer](docs/preview.png)

## Start in the browser

Double-click **LXSymbolCairn.html** in a recent desktop Edge or Chrome. The fictional Orbit Kit index opens immediately. Type `reset`, choose a qualified result and click **Copy reference**. If copying is blocked, use Ctrl+C or ⌘C on the selected text. **Save sample JSON** writes a reusable example. **Open snapshot** reads one file. The page works offline without Node.js, an account or an extension.

Use the file list to scope results. Expand or collapse branches, filter by kind and follow parent, child or same-name links. Press / for search, arrows to move, Enter to focus the result and Esc to clear search. Language starts in English. English and 简体中文 switch immediately. Only an explicit language choice is kept locally when browser storage permits it.

## Export from VS Code

1. In desktop VS Code 1.85 or later, use **Extensions → Install from VSIX…** and select **LXSymbolCairn.vsix**. This optional local package is unsigned.
2. In a trusted local workspace, run **LXSymbolCairn: Export Symbol Snapshot** from the command palette. Choose saved source files from one workspace folder. The editor calls its existing document symbol providers. Let them finish loading if necessary.
3. Review the paths, identifiers, one-based references and zero-based ranges. Cancel with Esc or choose **Save snapshot as…** and a new local JSON filename. Existing files are never overwritten. Use **LXSymbolCairn: English / 简体中文** for the extension language.
4. Open the JSON in the browser or point the adapter at it. After edits export again, reload the browser snapshot and restart the adapter.

One unsupported or empty document cancels the batch. Try one supported file, such as a saved TypeScript class. Choose at most 100 files of up to 8 MiB each. The exporter accepts simple Unicode identifiers and dotted names. Complex labels, such as source expressions, stop export. Other enabled providers may access documents under their own permissions. This extension does not read document bodies for the export or install language servers.

## Connect a local client

Extract **LXSymbolCairn-Adapter.zip**. Configure your trusted MCP client manually for stdio using Node.js 20+. Set the command to `node` with separate arguments `<adapter-folder>/main.cjs`, `--index`, `<folder>/snapshot.json`. Replace both placeholders with absolute local paths. Use `--lang zh-CN` for Chinese. See [client setup and tools](adapter/README.md). The browser is independent of the adapter.

## Data boundaries

- Input is UTF-8 JSON up to 8 MiB, 1,000 files, 10,000 symbols, root depth 0 through 32. Use relative slash-separated paths (up to 512 characters), labels up to 256 and qualified names up to 1,024. Empty labels, unsafe paths and invalid or out-of-parent ranges are rejected.
- Each file has a unique path and a symbols array. The outer object has a files array and optional generatedAt timestamp. A single file object and raw LSP arrays (also wrapped in result) work too. A bare DocumentSymbol array uses the alias document. SymbolInformation file URIs become numbered basename aliases. A supplied file object uses its explicit relative path.
- DocumentSymbol children define hierarchy. Flat SymbolInformation container names are labels only. Locations use zero-based UTF-16 positions with exclusive ends. Copying uses the selection start, or the flat location start, as one-based file:line:column. The ruler ends at the last indexed line. Unknown times are marked and exports older than 24 hours get a warning. Source files are never polled. This is a static index with no live LSP completion or reference analysis.
- No network requests by the page or adapter. Symbols, project paths and positions still disclose structure. Inspect exports and use a trusted client, which may transmit its inputs. The extension only writes a user-chosen new snapshot and its local language preference. To remove, uninstall the extension, stop the adapter, remove the client entry and delete unwanted files.

## Build and test

Version 0.1.1 is the initial local distribution. **LXSymbolCairn-Source.zip** contains the source and tests. Run `node build.cjs` from its extracted root to reproduce the HTML. Build the optional VSIX with `python build-vsix.py` (Python 3.10+ and a fresh output filename). The adapter ZIP contains the files in adapter/ at archive root. No runtime packages or external scripts are needed. Run `node --test tests/core.cjs tests/adapter.cjs`. See [test evidence](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).
