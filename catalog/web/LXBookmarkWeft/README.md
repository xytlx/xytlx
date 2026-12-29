# LXBookmarkWeft

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [简体中文](README.zh-CN.md)

Find bookmarks across several browser exports in one offline window. Keep the full folder trail, compare identical titles at different addresses and add tags without changing the original files.

![English workspace with folders, tag filters and the selected bookmark](docs/preview.png)

## Open the app

1. Save **LXBookmarkWeft.html** from the release assets to a local folder. If you already have a source ZIP, extract it and use the HTML at the top of the extracted folder.
2. Double-click the file on Windows or macOS. If it opens in an editor, use **Open with** and select a current desktop browser. No server, account, installation or network connection is required.
3. The first screen shows a working sample library in English. Choose **简体中文** or **English** in the top bar at any time. Only the explicit language choice is remembered, subject to browser storage settings.

Windows 11 Chrome and Edge were tested. macOS has not been tested. See [testing and build instructions](docs/testing.md) for the exact scope.

## Try a search

Select **Field notes** and **coast** in the sample. Three records match. Type `tide atlas` to narrow them to one. Select a result, add `weekend` and press Enter. Remove a tag with × or use **Undo** for the last tag change.

## Work with your own files

1. In each browser's bookmark manager, export bookmarks to HTML. Keep the originals. Choose **Import files** and select one or more files, or drag them into the app. The first successful import replaces the sample. Further imports append every row, including duplicates. If a file fails, the whole batch is rejected and your current library stays intact.
2. Choose a folder, select any number of tags and press `/` to search. All words and selected tags must match. Search covers titles, addresses, paths, tags and source filenames. Folders include descendants. The sidebar shows library totals. **Same title** shows exact titles with more than one distinct address. Use **Clear filters** to start a new search.
3. Check the address and source in the details pane. Copying an address does not open it. Review it before using it elsewhere. Type new tags separated by commas, then choose **Add**.
4. Choose **Save index** to download **all** rows, including filtered-out bookmarks. Check your browser's downloads. Open the index directly to read it offline, or start a fresh copy of the app and import that index to edit again. The index is a local reference file, not a browser sync or restore format.

## Privacy and limits

- Bookmarks and edits live in this tab. Save before refreshing, closing or starting over. The app never visits imported addresses, fetches icons or reads browser profiles. The index is plain text HTML with private URLs and filenames. Store it accordingly.
- Use complete UTF-8 Netscape-style exports with nested DL, DT, H3 and A elements. The text scanner reads comma-separated TAGS when present. A warning counts untagged imports. It cannot distinguish intentionally untagged items from tags a browser omitted. Missing tags cannot be reconstructed.
- The app keeps titles, addresses, folder paths, tags and source filenames. It ignores icons, timestamps, notes and empty folders. A missing title uses its address. Unsupported or malformed exports may be rejected or incompletely interpreted. Compare counts with your originals.
- Per import, choose up to 32 files with at most 32 MiB of browser HTML and 128 MiB overall. The library supports up to 10,000 rows, 32 folder levels, 64 tags per row and 160 UTF-16 units per tag. Large expanded text and facet counts are also bounded. Split very large libraries into separate sessions.

## Source and license

Version 0.1.1. **LXBookmarkWeft-Source.zip** contains the rebuildable project. **SHA256SUMS.txt** lists the two downloadable files. See [MIT](LICENSE) and [rights and privacy](RIGHTS.md).
