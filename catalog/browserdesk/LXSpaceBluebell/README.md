# LXSpaceBluebell 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Fold edits that only change spaces or tabs, check the remaining lines side by side and reopen each fold to see exactly what changed. [简体中文](README.zh-CN.md)

![A sample diff with trailing whitespace folded](docs/preview.png)

## Start offline

1. Save **LXSpaceBluebell.html** and double-click it in a recent desktop Chrome or Edge. No installation, server, account or internet connection is required.
2. Try the labeled sample. By default it has two folded pairs, four other pairs to review and one unpaired line. Click a dashed row or **Expand all**. Switch off **Show whitespace** to see raw text in place of dots and arrows.
3. Choose **New comparison**. Paste a complete unified diff including the `@@` line ranges, or select **Two texts** and enter the before and after versions. Each field also accepts a UTF-8 file. Click **Compare**. If counts are invalid, correct the input or use two texts. Canceling keeps the draft in the current tab.
4. Use **Export report** for a local JSON copy. All lines, including collapsed ones, are present. Export before closing or reloading.

## Inspect a web page

The extension is optional. The HTML file cannot inspect other tabs. For illustrated steps, open **Install extension** in the offline tool.

1. Extract **LXSpaceBluebell-Extension.zip** to a folder you can keep. Confirm that `manifest.json` is at its root.
2. Open `chrome://extensions` or `edge://extensions` in a desktop browser that allows developer extensions. Enable **Developer mode**, select **Load unpacked**, then select that folder. Pin the extension for quick access. See the official [Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world) and [Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading) instructions.
3. On an HTTP or HTTPS diff page, load the relevant lines. Click **LXSpaceBluebell** on the toolbar, then **Review this page**. Keep the popup open until the review tab appears. The snapshot covers recognized sections only. Return to the source page and repeat to refresh it. Reloading the snapshot expires it.
4. Browser settings, protected pages, local files and unsupported layouts can refuse inspection. Paste the text into the offline tool instead. To stop using the extension, remove it on the extensions page. For rollback, load a previously verified folder if available. This is the first release.

## What counts as whitespace

- **Trailing only** is the default. **Both ends** also covers indentation. **All horizontal** allows internal spacing changes, with a guard against changing word boundaries such as `a b` to `ab`. Only ASCII space and tab qualify. Dots and arrows mark them in edited lines. The tint inside a changed pair shows the interval between its common prefix and suffix.
- The reader aligns contiguous deletion and addition runs inside each hunk, using ordered matching lines as anchors. It aligns two full texts similarly. Repeated or moved lines can have multiple possible alignments. Unpaired lines stay visible. The review count includes whitespace changes outside the current rule. A changed final newline remains visible when the input carries that information.
- A fold is a textual comparison. Python indentation, strings, operators and Markdown hard breaks may change meaning. Inspect these before drawing conclusions. This tool does not edit files, approve changes, pick patches or merge branches.
- Reports use stable English keys and codes in both languages. Each group holds file and hunk labels and ordered rows. Each side is null or has `line`, `text` and `noLF`. An unpaired row is `add` or `remove`. The other kinds are `change`, `same` and `space`. CRLF and LF compare as line separators. Reports preserve horizontal whitespace, not original encodings or patch bytes.

## Scope and privacy

The reader recognizes visible text in pre or code blocks with complete unified hunks. It also recognizes adjacent table rows with a single addition or deletion cell (`blob-code-addition`, `blob-code-deletion` or matching `data-diff-type`) and one `.blob-code-inner` or `[data-code-text]` carrying raw text without the sign. Such groups use relative line numbers (`relative: true`). Hidden or editable areas, forms, iframes, split tables, virtualized content, rich markup with line breaks and nonstandard diffs may be skipped or rejected. It cannot recover spaces stripped by a host page. Check the original if completeness matters.

Inputs are limited to 1,600 lines, 240,000 UTF-16 units and 6,000 units per line. The web scan also caps candidates at 12,000 elements, 120 blocks, 240,000 units in total and 1,600 aligned rows. Split larger inputs at hunk boundaries.

The toolbar grants **activeTab** for temporary access. **scripting** runs a packaged reader once in the isolated main frame after you press the review button. There are no permanent host grants, background workers, tab-list permission or remote scripts. One new extension tab receives the snapshot in memory. The extension never modifies the source page or its URL. Neither edition makes network requests or saves document content automatically. Reports may contain sensitive code. Check downloads before sharing.

English is the initial language even on Chinese systems. Use **English** or **简体中文** to switch without changing the comparison. Only the explicit choice is stored in local browser storage, separately by origin. A blocked or invalid preference falls back to English at startup. File URL storage can vary by browser.

## Source and tests

**LXSpaceBluebell-Source.zip** contains the project. Run `node build.cjs` from its extracted root to rebuild the standalone HTML using Node built-ins and the included files. Run `node --test tests/core.cjs` to verify the core. See [testing](docs/testing.md) for the actual browser matrix and replay steps. **SHA256SUMS.txt** covers all three downloads. [MIT license](LICENSE) · [Rights](RIGHTS.md)
