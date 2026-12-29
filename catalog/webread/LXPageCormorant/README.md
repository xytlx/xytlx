# LXPageCormorant

Read a long list in small batches and decide when to continue. Turn a loaded web list into manual pages, or paste lines into the standalone reader and save a page or bookmarks as plain text.

[简体中文](README.zh-CN.md) · Version 0.1.0 · [MIT](LICENSE)

![Standalone reader showing five coastal field notes](docs/preview.png)

## Start with a text list

1. Double-click **LXPageCormorant.html**. The file works offline in a recent desktop Chrome or Edge browser. No installation, account or server is needed.
2. Try **Next** in the sample, or click **Paste a list**, paste one item per line and select **Open list**. Blank lines are skipped. Duplicates and other spacing are retained. The limit is 10,000 items and one million UTF-16 code units.
3. Pick a size, use the page index or enter a page number and press Enter. **Save page** downloads the current batch as UTF-8 text. Use the bookmark symbol to collect items across pages. **Bookmarks** lets you revisit them or save them in list order.

**Alt + /** finds actions. Enter focuses a matching control and Esc returns. Canceling the editor keeps the draft. **Use sample** returns to the built-in notes. A different list clears current bookmarks. Save any results before reloading or closing. The file remembers only an explicit language choice in local browser storage. It never reads another tab. Plain-text export uses LF endings and includes a final newline.

## Use the browser extension on a website

1. Extract **LXPageCormorant-Extension.zip** to a folder you can keep. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. In a source checkout select `extension/`. Pin LXPageCormorant from the extensions menu if convenient.
2. On a regular web page, click the extension icon. Set **Items per page** (1–100, initially 20). Click **Choose a list**, then click one item. Keyboard users can use **Find next list** to cycle through candidates. Check the outline and count before **Start paging**. Use the two-way arrow to move the panel. Esc cancels.
3. Use **Previous**, **Next** or **Go**. Change the batch size with **Apply**. Newly inserted items stay hidden until **Include new items**. Acceptance follows the site's current order and keeps the first item of your previous batch in view within the new page. Its page number can change.
4. **Restore original list**, Esc, the close button or clicking the extension icon again releases the hidden rows. This leaves the site's latest content in place. Reload the tab if a site interferes. Close the panel before disabling, removing or replacing the extension. You can remove the extension from the extensions page and delete the extracted folder afterward.

### Compatibility and privacy

- English is the default even on a Chinese system. Each edition remembers English or 简体中文 locally only after selection. You can switch during use without replacing your content. Unavailable storage limits the preference to the session.
- Manifest V3 uses **activeTab** for temporary access after your click, **scripting** to show the controls in the top document and **storage** only for the language choice in extension-local storage, separate from the site. No permanent host access, telemetry, external libraries or remote code. The extension does not export page content.
- The extension groups **already loaded** nodes. It does not request more items, click through pages, simulate scrolling or block network access. The site can still load, reorder or remove entries, including in response to layout changes. Paging does not free the site's memory. The site can see changes to its document.
- Intended for a uniform list of 2–2,000 ordinary visible direct children. Mixed, hidden, positioned, actively changing or recycled rows may be refused. A suspected replacement or structural change ends paging conservatively. Detection is heuristic. Avoid virtual feeds, forms and sensitive pages. Embedded frames, closed components and protected browser pages are unsupported. A **!** on the icon means to try another regular web page.
- The reader and extension use separate sessions. Neither saves your list, your reading position or bookmarks on disk. Downloaded text remains wherever your browser saves it.

## Build and check

Use Node.js 22 or later for development. Run `node build.cjs` to regenerate the standalone HTML, then `node --test tests/core.cjs`. The extension directory is ready to load. Browser tests additionally require Playwright and the named desktop browsers. See [test instructions and scope](docs/testing.md) and [rights](RIGHTS.md). Use SHA256SUMS.txt to compare the three release files before opening.
