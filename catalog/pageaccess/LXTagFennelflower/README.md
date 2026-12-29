# LXTagFennelflower 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find which hashtags occur in the same posts, filter those posts and jump back to the evidence on a loaded web page. You can also explore a list of your own notes offline.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Offline index with original field notes](docs/preview.png)

## Choose an entry point

- **Try it now.** Double-click `LXTagFennelflower.html` in a current desktop Chrome or Edge browser. The 18 field notes are examples. Choose **Import text**, paste one post per line or open a UTF-8 .txt file, then choose **Build index**. The arrow beside a result shows its original line. This local file cannot read other tabs.
- **Use a loaded web page.** Extract `LXTagFennelflower-Extension.zip` to a folder you can keep. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, click **Load unpacked** and select the directory containing `manifest.json`. Use the extensions menu to pin the icon if desired. Keep the directory in place.
- **Read the code.** Extract `LXTagFennelflower-Source.zip`. It includes this guide and a ready-to-open HTML file. The `extension` folder is also loadable. The release checksum list is `SHA256SUMS.txt`.

## Explore a page

1. Load a public HTTP or HTTPS page whose content you can process. Optionally select some public text first. Click the toolbar action. A selection counts as one post and takes priority over the page.
2. Choose a tag, a populated matrix cell or a row under **Top pairs**. Try **#Garden** with **#Bees** in the sample. Five posts contain both. Select more tags and switch between **All selected** (intersection) and **Any selected** (union). The search field narrows the tag list. The reset arrow clears filters.
3. Use the target button beside a result to scroll to and highlight its source for about six seconds. Press Esc if the popup covers it. For a selection the highlight targets its surrounding block. If the page has changed, use **Rescan** or reopen the tool. A fresh scan replaces the index. No permalinks are guessed.
4. **Export counts** saves `hashtag-counts.json` with total posts, tagged posts, tag frequencies and unordered pair counts for the **whole sample**. It contains no excerpts, source URLs or user identities added by the tool. Tag names themselves may be sensitive. Check the file before sharing. **Clear index** discards the in-memory data. Close the extension popup to forget its results.

The matrix shows the most frequent seven tags in the file or six in the extension, in descending post count. The diagonal shows that tag's total. Each other cell gives the number of posts that contain both tags. The ranking and matrix always refer to the full sample. Only tagged posts enter the results. Each tag contributes at most once per post. Ties keep the first observed order.

## What the tool reads

- The extension reads rendered `article` and `[role="article"]` elements in the main document, including loaded content outside the viewport. It skips nested article text in the parent, hidden elements, controls, editable areas, forms, common code blocks and navigation. It does not look through frames or shadow trees, fetch posts, scroll to load content or monitor subsequent edits. Virtualized, unmarked or unusually styled pages may have incomplete results. Select public text manually if needed. Internal pages, extension stores and other protected pages may block access.
- Offline text uses one nonempty line per post and skips fenced code. Use # or ＃ followed by Unicode letters, numbers or underscores, including at least one letter. Combining marks are supported. Keys use NFC and lowercase matching. The first spelling is displayed. URL fragments, inline code, common preprocessor directives, numbers and 3/4/6/8-digit hex colors are filtered heuristically. A real tag such as `#Cafe` can look like a color. Emoji-only tags, punctuation inside tags and every site's individual parsing rules are outside the supported syntax.
- Limits per scan are 1,000 posts, 500,000 UTF-16 units, 32 distinct tags per post, 64 code points per tag and 30,000 distinct pairs. File uploads are limited to 2 MB. Web scans also cap candidates at 5,000 and traversal at 75,000 nodes. Select a smaller section or split large files.
- English is the initial language even on a Chinese system. Switch to 简体中文 at any time. Each entry point stores only its own language choice in local storage when available. An unknown preference falls back to English. With storage disabled, use the switch each session. User text and JSON field names do not change language.

## Permissions and privacy

The Manifest V3 extension uses [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) for temporary access after an explicit toolbar action and [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting) to run the packaged reader and locator in the isolated world of the current main document. No broad host grants, tabs permission, resident content scripts, background worker, remote code, analytics, accounts or network services. The popup holds tags, brief excerpts and local position checks in memory. The offline editor retains text only in the open page. The original page can observe scrolling. Use only content you have permission to analyze.

## Build, checks and removal

No runtime installation is needed for the HTML file. The extension needs a desktop Chromium browser that allows unpacked MV3 extensions and document-targeted script injection. Managed browsers may disable this. Rebuild the HTML with `node build.cjs` using Node.js 20+ and built-in modules. Run `node --test tests/core.cjs`. [Browser checks](docs/testing.md) require test-only tools. Tested on Windows 11 with Chrome and Edge. macOS has not been tested.

This is the initial release. Close and remove the file to stop using it. Remove the unpacked extension in the browser's extensions manager before deleting its directory. Keep an older folder for rollback when upgrading. There is no index migration. Save the original input separately.

MIT © 2026 xytlx.
