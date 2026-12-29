# LXGrantGleam

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review two local userscript versions before deciding whether to update. See how page matches, declared capabilities and external references changed, then jump to the exact lines and save a plain-text review.

[简体中文](README.zh-CN.md) · [Test record](docs/testing.md) · [Rights](RIGHTS.md)

![Reviewing an original example in LXGrantGleam](docs/preview.png)

## Start in a desktop browser

Double-click **LXGrantGleam.html**. Use a current desktop browser with JavaScript enabled for this page. No installation, account, server or runtime package is required. The opening example is fictional. Try selecting **@grant**.

1. Drop two UTF-8 text files or choose **Open files**. Check the file names. The first file is the previous version. Swap them with the center arrows or select either file heading to replace that side. Loading one file from the example starts a fresh comparison.
2. Select a declaration to compare its values and jump to a line. **Changed only** filters the index. **Body only** skips the header. Use the arrow buttons to visit change blocks, choose a version and enter an original line number to jump, or reveal folded context. A replacement counts as both a minus and a plus.
3. Add **Review notes**, then choose **Export review**. The browser saves `LXGrantGleam-review.txt` with file names, all indexed declarations, changed lines with original numbers, warnings and notes, regardless of the visible filter. Check the contents before sharing.

The interface starts in English. Use **简体中文** at the top to switch immediately. Only an explicit language choice is stored locally. If storage is disabled or the file location changes, the preference may not persist. Notes and input are held in the tab. Export before replacing files, reloading or closing it.

## Scope and limits

- Only explicitly selected files are read. No extension permissions or network requests. The page does not execute, install, fetch or update userscripts. **External references are displayed as text only. A comparison cannot establish safety.**
- Use UTF-8 plain text, up to 1 MiB, 10,000 lines and 16,384 UTF-16 units per line, per file. A final newline introduces an empty line. BOM and CR/LF style are ignored. If reading fails, check the encoding and limits, then choose the files again. The last valid pair is preserved.
- The index uses the first complete leading `// ==UserScript==` through `// ==/UserScript==` block. Blank lines and line comments may precede it. Code, block comments or malformed markers can prevent recognition. A missing or broken header gives a warning and leaves the file available as raw text.
- Keys are case sensitive. Values are trimmed for grouping, with duplicate counts and same-key ordering retained. The index reports net changes per key. Inspect **Full script** for whitespace, order across keys and exact text. This is a textual comparison with limited visual highlighting. It does not interpret manager-specific defaults or validate URLs.
- Very large edit regions use unique matching lines and positional pairing with a warning. Repeated lines may have several plausible alignments. Check original line numbers.

## Files and verification

Version 0.1.1 is the initial release. `LXGrantGleam-Source.zip` contains the source and tests. Compare the HTML and ZIP hashes with `SHA256SUMS.txt`. To switch versions, open the chosen HTML. Keep a copy if you want to roll back.

From the source root, use Node.js 22 or newer to rebuild and run the core tests. These steps need only built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
```

The build inlines the local sources into `LXGrantGleam.html`. For optional desktop browser testing, see [the test record](docs/testing.md). Windows desktop Chrome and Edge were tested. macOS has not been tested.

MIT © 2026 xytlx.
