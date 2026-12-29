# LXStashMural 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Carry selected native tab groups to another desktop, review every destination and reopen them in a separate window. Transfer one plain JSON file yourself. No account or sync service is required.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Offline editor with fictional groups](docs/preview.png)

## Open a file or try the sample

Double-click **LXStashMural.html** in a current desktop Chrome or Edge browser. The single file works offline. It opens with fictional data. Click **Open archive** to replace the example with a v1 JSON file. Check groups on the left, use the arrows to reorder groups or pages, and use the pencil to change a title, color, collapsed state or address. Removing the last page removes its group. Undo keeps up to 15 changes in this tab. Export before closing or reloading.

**Merge file** is available with a real archive or a browser snapshot. It appends groups and keeps the first instance of each browser-normalized URL across all groups, including unchecked groups. **Remove duplicates** works on checked groups using the current preview. Both operations discard groups that become empty. Different fragments count as distinct links. **Export JSON** downloads a new file with just the checked groups. Confirm the download before discarding edits.

## Move live groups

1. On both computers extract **LXStashMural-Extension.zip** to a folder you will keep. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, then select the folder containing `manifest.json`. Managed browsers may restrict this.
2. On the source computer open LXStashMural from the browser's extensions menu. Click **Read tab groups** and check the groups you want. Review URLs and titles. Optionally turn on **Remove URL queries**. Click **Export JSON**.
3. Move the JSON file privately. In the destination extension choose **Open archive**, check the preview, then **Review restore**. Confirm only trusted addresses. A separate window opens with the chosen groups in order. The original window stays intact. Check the result in the workbench before retrying any failures.

The offline HTML cannot inspect browser tabs or create native groups. The extension requires no running server, Node.js or file access setting. Remove it through the browser's extensions page. Keep a copy of your JSON separately. For a rollback, load a previously trusted folder and use its compatible archives.

## Limits and privacy

- Only open, native groups in ordinary, non-private windows are read. No saved-only groups, browser pages, local files, ungrouped tabs, cookies, page contents, forms, history or login sessions are transferred. Unusable tabs are skipped when scanning. Invalid files are rejected as a whole.
- Manifest V3 permissions are **tabs** for tab URLs and titles, and **tabGroups** for group metadata and restoration. These permissions have browser-wide scope. The toolbar action only opens the workbench. Reading requires another explicit click. No host permissions, injected scripts, page listeners, telemetry, remote assets or automatic uploads.
- **Files are plain text.** Review titles, paths, queries and fragments. Removing everything after the first query delimiter and before a fragment can break links. It does not redact titles, paths or fragments. URL user information is rejected. Opening websites sends ordinary browser traffic and can use existing sessions. The browser's own history, sync and download settings still apply.
- Only LXStashMural v1 UTF-8 JSON. At most 1 MiB, 20 groups and 100 total tabs per archive. Limits in UTF-16 code units are 256 per group title, 1,024 per page title and 4,096 per absolute HTTP(S) address. All selected groups go into one ordinary window with a blank landing tab to keep collapsed groups closed. Restored page titles come from websites. The report counts tab creation and identifies tab or group failures by position. It does not guarantee page loads. Do not close the workbench during restore.
- English is the default. Choose English or 简体中文 at the top. Only an explicit language choice is saved locally when available. Switching keeps your work and does not translate data or JSON keys. Browser dialogs use browser preferences.

## Build and test

The source ZIP is for developers. With Node.js 20+ run `node build.cjs` to regenerate the offline file from `extension/`, then `node --test tests/core.cjs`. Browser checks require separate Playwright and installed desktop browsers. See [test procedures and coverage](docs/testing.md). Windows tested. macOS not tested.

MIT © 2026 xytlx. See [LICENSE](LICENSE).
