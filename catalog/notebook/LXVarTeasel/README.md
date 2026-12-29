# LXVarTeasel 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare Python variables across two runs without sharing their contents. See which names appeared or disappeared and inspect changes in type, length, shape and shallow size.

[简体中文](README.zh-CN.md) · [Adapter guide](adapter/README.md) · [Testing](docs/testing.md)

## Try it offline

Double-click **LXVarTeasel.html** in a current desktop browser. The page opens in English with a synthetic training example. Select `batch_view` to see why a view can change shape while its shallow size stays constant. Click a column to sort or use ↑ and ↓ on a variable name to inspect neighboring rows.

![Offline comparison of two synthetic Python snapshots](docs/preview.png)

## Compare your own runs

1. Extract **LXVarTeasel-Adapter.zip**. Place `snapshot.py` in your working directory or on your existing Python import path. Use a trusted CPython 3.10+ session. The collector only uses the standard library.
2. Run the following example in the same process as your data. Replace the dictionary with just the names you want. Use fresh filenames each time. Existing files are never overwritten by `save`.

```python
from snapshot import save

rows = [1, 2]
save({"rows": rows}, "before.json")
rows.append(3)
save({"rows": rows}, "after.json")
```

3. Choose **Open snapshots** and select both files. Check A (before) and B (after). Use the swap button if necessary. For precise ordering you can open A and B separately using their file slots. The first local file replaces both samples. The main button starts a fresh selection. One file alone enables inspection.
4. Search by name or filter by status and type. Type matches either side. The table shows B where present and A otherwise. Bars use the largest displayed-side size across the original set as their reference. The detail chart uses the larger of the two sizes for that variable. Use **Export diff** to download all changed, added and removed records, including filtered-out ones.

For automation with Node.js 20+, run this from the extracted adapter directory. The tool writes JSON to standard output and a summary to standard error. Redirect to a new file if needed.

```sh
node main.cjs before.json after.json
node main.cjs --lang zh-CN --help
```

## Measurement and privacy

- Select an ordinary dictionary with public Python identifiers up to 128 characters. Skipped entries are counted without names. No traversal of nested objects, value previews, serialization of contents, kernel attachment or background collection.
- Supported exact types and the file contract are in the [adapter guide](adapter/README.md). Shape is available for `array.array` and `memoryview`. Third-party objects and subclasses are skipped. Compare snapshots from the same interpreter environment. A missing name may reflect a skipped type.
- Shallow bytes use `sys.getsizeof`. Referenced objects and a view's backing buffer are excluded. Aliases are counted per name. Equal metadata can hide different values. Variable names, sizes and counts can themselves be sensitive. Review them before sharing.
- Limits per file are 8 MiB, 10,000 entries and UTF-8 JSON. The browser only reads files you choose, keeps the current pair in memory and stores only an explicit language choice locally when allowed. Invalid preferences fall back to English. The page needs no network, service, installation or account.
- This initial release has no migration step. Keep the original snapshots. Close the tab to discard the view, or remove the standalone files to uninstall. Language preferences may remain in browser storage.

## Build and verify

The source archive includes the ready-to-open page. From its extracted root, use Node.js 20+ to run `node build.cjs` to recreate the exact standalone HTML with built-ins only. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs` with Python available for the latter. [Testing](docs/testing.md) covers the optional Playwright checks, environment and untested platforms. MIT, copyright 2026 xytlx.
