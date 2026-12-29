# LXTabGrevillea

Find a passage across the loaded pages you choose, compare matching excerpts and jump back to the exact words in the original tab. The standalone file offers the same search and reading tools for pasted text or local notes.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![The offline workspace showing sample excerpts grouped by page](docs/preview.png)

## Search open tabs

1. Extract **LXTabGrevillea-Extension.zip** to a folder you can keep. With a source checkout use the **extension** folder directly.
2. In a recent desktop Chrome or Edge browser open **chrome://extensions** or **edge://extensions**. Enable **Developer mode**, click **Load unpacked** and select the folder containing **manifest.json**. Pin LXTabGrevillea for easier access. A managed browser may disallow unpacked extensions.
3. On each fully loaded HTTP or HTTPS page you want to search, click the extension icon and choose **Add this tab**. Wait for confirmation. Adding the same tab again updates its snapshot.
4. Choose **Open search** in the popup. Type a word or phrase. Uncheck pages to exclude them temporarily. The small ticks show the relative positions of matches from start to end.
5. Click a result for the full captured text. Use the arrows to move between matches, including across pages. **Locate in tab** selects and scrolls to the original text. Return to the search tab to continue. If the page changed, add it again.

The extension is local and unsigned. Remove it through the same extensions page. The HTML file below works without installing anything.

## Search offline text

Double-click **LXTabGrevillea.html** in a recent desktop browser. It starts with four fictional sample pages. Choose **Add text** to paste a page or **Import files** to open UTF-8 .txt or .md files. The first successful addition dismisses the samples. Add another page to compare sources. Reloading discards your work. Clear all pages to access **Load sample**.

The file cannot inspect other browser tabs. Opening a result locates the passage in the supplied text. No account, server, installation or internet connection is required for the file.

## Controls and boundaries

- The top-right language button switches between English and Simplified Chinese. English is the default. Only explicit language choices are stored locally. Storage restrictions may prevent remembering a choice.
- Literal search trims outer query spaces and ignores case unless **Match case** is on. The query accepts up to 256 UTF-16 units. Matches do not overlap. Enter and Shift + Enter in the search field cycle forward and back. Alt + / finds an action, Enter focuses the first choice, Escape returns.
- Each workspace accepts up to 12 pages of 200,000 UTF-16 units each. Results and export are limited to the first 300 matches per page. Extension capture also rejects DOMs beyond 60,000 visited nodes or depth 150. Browser memory limits can apply sooner.
- **Export results** saves a UTF-8 text file containing the query, page titles and excerpts. Keep it private if any source is sensitive. Removing one page immediately forgets its snapshot. Clearing all asks for confirmation.
- Only readable text nodes in the main HTML document are considered. It skips form subtrees, standard controls, editable regions, common hidden elements and embedded frames. No OCR, PDF, browser settings pages, unloaded tabs, shadow trees, incognito or background crawling. Visibility is estimated from DOM layout and styles. Custom widgets, clipped or virtual content and whitespace across elements may differ from what you see. Phrases spanning separate blocks may not match.

## Privacy and permissions

The Manifest V3 extension has **activeTab** for temporary user-initiated access, **scripting** for a one-time read on Add and a fresh check and selection on Locate, and **storage** for session memory shared between the popup and search workspace. There are no host grants or permanent site permissions. Opening the popup alone does not read page text. The cleanup worker listens for tab loading, discard and removal to forget old snapshots. It never reads the body.

A snapshot contains a title, visible text, tab and document identifiers and a timestamp. Unchecking only excludes a snapshot from search. Use the × button or Clear all to discard it. Snapshots can outlive the search tab until removed, the source reloads or closes, or the browser session ends. Dynamic text can become stale. A mismatch on Locate removes that snapshot. A site can observe normal selection and scroll events. Neither edition uploads content, sends analytics or runs downloaded scripts. Only work with pages you are permitted to use.

## Build and test

Node.js 22+ can regenerate the offline file with `node build.cjs`. Run `node --test tests/core.cjs` for dependency-free tests. [Browser checks](docs/testing.md) additionally require Playwright and the corresponding desktop browsers. Neither is bundled as a runtime library. See [LICENSE](LICENSE) for MIT terms.
