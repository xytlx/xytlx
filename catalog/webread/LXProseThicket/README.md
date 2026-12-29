# LXProseThicket

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find repeated phrases, similar sentence openings and recurring transitions in an English or Chinese draft. Jump from a pattern to each occurrence and decide what to keep.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [Testing](docs/testing.md) · [MIT](LICENSE)

![Sample passage and grouped results](docs/preview.png)

## Check a local draft

Double-click **LXProseThicket.html** in a current desktop Chrome or Edge browser. No installation, server or network is needed. The first view is a working sample. Choose **Paste text** or **Open file**, then **Check text**. The file reader accepts UTF-8 .txt and .md as plain text. **Edit draft** returns to the last checked draft even after opening the sample. A new check replaces the previous draft in memory. Closing the page discards it.

## Check text on a website

1. Extract **LXProseThicket-Extension.zip** to a folder you intend to keep. It should contain manifest.json directly.
2. Open `chrome://extensions` or `edge://extensions` in the address bar. Enable Developer mode and choose **Load unpacked**. Select the extracted folder. Pin LXProseThicket in the extension menu.
3. Select visible prose on an ordinary page and click the extension icon. The selection is released after scanning. The panel can move to the opposite side. Close it with **×** or press Escape while focused inside. To replace a review, make a new selection and click the icon again.

The offline page includes an illustrated installation guide. The source archive is for development. It is not required to use either edition. Remove the extension through the browser's extensions page, then delete its extracted folder if desired. Keep a prior folder separately when replacing a version.

## Review and export

- Pick a group, then use the left and right arrows below the list. Dark red identifies the current occurrence. Colored labels, symbols and counts distinguish patterns. The small bars compare counts against the most frequent result. The offline page also has paragraph buttons.
- **Filters** sets a minimum count and accepts literal groups to ignore. Restore a group in the same panel. The category tabs change the view. **Clear highlights** removes the marks and keeps the review available.
- **Export report** requests a UTF-8 text download with the matched wording, counts and one-based paragraph and UTF-16 positions. It includes all non-ignored groups meeting the threshold, even outside the current category. Repeated passages may be sensitive. Check the file before sharing.

## Scope and privacy

English is the initial language. English and 简体中文 are the only choices. Each edition remembers its own explicit language preference locally when storage is available. Drafts, selections, settings and ignore lists are temporary. There is no analytics, account, upload, remote code, automatic rewriting or authorship classification. The website itself can observe selections and visible marks. Use the offline edition for material you want to keep away from websites.

The Manifest V3 extension requests only three permissions.

| Permission | Purpose |
| --- | --- |
| activeTab | Access the active tab after a toolbar click |
| scripting | Run the bundled review code in its main frame |
| storage | Remember the language in local extension storage |

No persistent host access or automatic content scripts. Forms, editable areas, code blocks, hidden or clipped elements and frames are skipped conservatively. An **!** badge indicates that the browser blocked access or injection failed. Select text on a regular website or use the offline edition. Complex layouts, dynamic updates and custom components may omit text or invalidate positions. Reselect after page changes.

## Matching limits

Up to 30,000 UTF-16 units per draft or selection. The page reader also limits traversal to 20,000 visited nodes. Nonempty lines form offline paragraphs. Web positions follow visible text blocks within the selection.

English phrases start at two case-insensitive words, Chinese sequences at three consecutive Han characters. Some common function-word pairs are suppressed. Shared sentence prefixes flag similar openings. A short connector list also recognizes shorter transitions. The scanner extends shared runs, collapses nested matches and counts non-overlapping copies within each group. A shorter phrase may remain if it recurs independently. Punctuation, abbreviations, words over 80 units and language boundaries may affect matches. This is a literal review aid. Check deliberate repetition in context.

## Rebuild

With Node.js 20 or newer, run `node build.cjs` at the source root to rebuild LXProseThicket.html from the web shell and shared review files. Run `node --test tests/core.cjs` without installing packages. Browser tests need a separate Playwright installation and the desktop browsers. See [test procedures](docs/testing.md) and [rights](RIGHTS.md).
