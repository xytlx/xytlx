# LXTrailMast 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Split an offline Hoppscotch JSON collection into stable files for review. Change one endpoint and only its request and one checksum change. Rebuild unchanged exports byte for byte, including UTF-8 BOMs, whitespace, numeric spellings and unknown fields.

[简体中文](README.zh-CN.md) · [CLI](adapter/README.md) · [Tests](docs/testing.md) · [Rights](RIGHTS.md)

## Start with the sample

Double-click **LXTrailMast.html** in a current desktop Edge or Chrome browser. No installation, server, account or network required. The sample uses fictional trails and reserved example addresses.

1. Select a request and use **Edit → Review edit** to see a changed block. **Undo** restores the version you opened. **Open JSON** replaces the in-memory set with a synthetic export.
2. **Download ZIP** creates a fresh baseline with `index.json` and one JSON file per request under `requests/`. Select **Index** or a request and use the download icon for that individual file. After edits, use the ZIP for a consistent new set. The individual index retains the original checksums for comparison.
3. Select **Rebuild** to check the current set. **Open ZIP or files** accepts an untouched archive created by this tool or all individual JSON files at once. For external edits, extract the ZIP and use **Open folder** on the dedicated root containing the index. Review changes before confirming and saving `collection.json`. Downloads use your browser's usual location.

![The sample request and the result of comparing the rebuilt bytes](docs/preview.png)

## Boundaries

- Use **only synthetic, secret-free data**. Manually inspect headers, URLs, scripts, bodies, environments and private paths. Put private exports, working copies and environment files in your own ignore rules before sharing. No rule files are changed. Heuristics reject common literal tokens, passwords and credential headers. They can miss secrets and reject benign data. Use placeholders such as `<<TOKEN>>`. There is no automatic sanitization.
- Input is a nonempty array of collections or one collection object with a nonblank `name`, `requests` array and optional nested `folders` arrays. Requests need a nonblank name and string endpoint. Only UTF-8 JSON with unique object keys. Limits include 10 MiB, 5,000 requests, 5,000 collections, 96 nesting levels and 300,000 values. No environment, Postman or arbitrary ZIP import. No upstream schema migration or guarantee of acceptance by a specific client version.
- Each path combines an ASCII name hint and a shortened SHA-256 of the ID and occurrence, falling back to the collection trail, request name and occurrence. Renaming a request can rename its file. Duplicate IDs are flagged and retained in order. Reordering indistinguishable items can reassign suffixes.
- The index interleaves untouched source segments with ordered file references. It includes collection metadata. Preserve the layout, paths and index. Hashes detect drift relative to the supplied index and cannot establish authorship. Imported changes show paths, since old request bodies are absent. In-page edits compare a contiguous changed block. Whitespace around an edited request object comes from the index. The CLI guide covers exit codes and rebuilding.
- The app reads only selected files, downloads on request, never sends requests, runs scripts, contacts a service or operates Git. Scripts survive as text and can be active in other software. Browser APIs cannot verify disk links. Use the CLI for link checks in a local, stationary directory. Never use a directory controlled by another process. Reloading or opening another set clears unsaved work.
- English first. The page remembers only an explicit language choice when local storage works. The CLI stores its own explicit choice next to the adapter. Preferences are independent.

## From source

Use Node.js 20+ with its built-in Web Crypto. Run `node build.cjs` in the extracted source root to produce the standalone page. Run `node --test tests/core.cjs tests/adapter.cjs` with no extra packages. Browser tests require an existing Playwright installation and desktop browsers. See [testing](docs/testing.md) for the commands and platform limits. MIT © 2026 xytlx.
