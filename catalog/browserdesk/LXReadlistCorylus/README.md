# LXReadlistCorylus

Back up your browser reading list, compare it with a second copy and restore only the articles and read states you choose. You can also merge two JSON exports offline.

[简体中文](README.zh-CN.md) · [Test procedure](docs/testing.md) · [License](LICENSE)

![Comparing two sample reading lists](docs/preview.png)

## Choose a starting point

- **Two files** — Double-click `LXReadlistCorylus.html` in a desktop browser. The initial lists are fictional samples. Click **Open your files** to choose your current JSON. Both samples disappear. Choose **Incoming list** in the sidebar for the second JSON.
- **Browser reading list** — Extract `LXReadlistCorylus-Extension.zip` to a folder you will keep. In desktop Chrome, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Click LXReadlistCorylus in the Extensions menu. Choose **Read browser list**, then **Back up list**. Check the JSON in Downloads before making changes. In a second profile, load the same extension, read that profile's list, make its own backup and choose the saved file under **Incoming list**.
- **Source** — Extract `LXReadlistCorylus-Source.zip`. The included HTML and `extension/` are ready to use. Run `node build.cjs` with Node.js 22+ to rebuild the HTML from the extension's local resources. No build packages are needed.

The standalone HTML cannot access your browser list. The extension requires the [readingList API](https://developer.chrome.com/docs/extensions/reference/api/readingList), available in desktop Chrome 120+. Edge users can try the same steps at `edge://extensions`. [Microsoft lists this API as unsupported](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/api-support#unsupported-apis). The tested Edge build exposed it. Do not assume that other versions or a particular browser sidebar use the same store. If the API is unavailable, use two files. Managed browsers may restrict unpacked extensions.

## Review and save

1. Open a row to inspect the full URL, titles, read states and available timestamps. Search checks both lists. The status filter matches either version. **Select all new** includes new entries outside the current filter or page. Conflicts always require individual approval.
2. A conflict replaces the title and read flag together. **Current only** items are retained. An unchecked new entry is skipped. No entries are deleted. In file mode, **Export merged JSON** downloads a new file. Check the selected count first. With zero selections, the result contains only the current list.
3. In browser mode choose **Review changes**. Check the full selection, then **Apply to browser** or cancel. Each URL is checked before writing and read back afterwards. An entry already matching the desired state counts as verified. If an entry fails, open its row for the reason. **Retry failed** checks selected failures again. If an item changed elsewhere, refresh the current list and approve the revised comparison. Refreshing or changing a source clears selections.
4. To reverse replacements, compare with your previous backup and choose its versions. Remove any unwanted additions using the browser's own controls. Writes are individual operations, with no atomic lock or bulk undo. Avoid concurrent edits. Keep this page open until verification ends.

Only English and 简体中文 are available. English is the default. The language switch keeps your work. **Alt + /** searches actions, Enter focuses the result, and Escape returns. Theme selection lasts for this page.

## Data and privacy

Use UTF-8 JSON, up to 10 MiB and 10,000 entries per file or export. Accepts a raw array or a version 1 object as shown here.

```json
{"format":"LXReadlistCorylus","version":1,"entries":[
  {"url":"https://example.org/atlas#p1","title":"Atlas","hasBeenRead":false}
]}
```

Use HTTP or HTTPS URLs without spaces, backslashes or credentials (up to 8,192 characters), string titles (up to 4,096 characters) and Boolean read flags. Limits count UTF-16 units. URL comparison uses browser URL serialization including query and fragment. Resolve duplicate URLs within a file before import. Invalid files leave your last valid preview intact. Only the fields above and optional numeric `creationTime` and `lastUpdateTime` in epoch milliseconds are exported. The browser assigns its own dates on writes. File output keeps current order and appends accepted additions. Browser ordering may vary. Bookmark HTML, page contents and offline article copies are outside this format.

The only extension permission is `readingList`, for explicitly requested queries, additions and updates. The toolbar opens a local tab. There is no site access, tracking, automatic sync or network service. The app keeps lists in memory and saves only your explicit language choice in local storage when available. The browser itself may sync changes or retain downloads. JSON files are plain text and can contain sensitive titles, query parameters and URLs. Keep them private. Close the page to discard the preview. Remove the unpacked extension from the extensions page when done. Uninstalling does not undo browser changes.

MIT © 2026 xytlx. See [rights and compatibility](RIGHTS.md).
