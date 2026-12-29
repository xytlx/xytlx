# LXPinEgret

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep a separate set of frequently used links for each tab group and a shared row you can reach from every group. In the toolbar, one click returns to an exact match in the active group or opens one new tab there.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [MIT](LICENSE)

![Offline editor showing example shelves](docs/preview.png)

## Try it offline

Double-click **LXPinEgret.html** in a current desktop Chrome or Edge. No installation, account, server or network is needed. First launch shows editable example links on reserved domains. **My shelves → New group → Add shortcut** creates your personal list. Sample edits stay separate. Use the shared row's plus button to add a common link. Click a title in the editor to copy its URL.

**Export** downloads the displayed list as UTF-8 JSON. **Import** accepts a file or pasted JSON. Review the counts before confirming replacement of all personal groups and shared pins. Cancel to keep the original. Back up first. The editor and extension use separate storage, so export and import to transfer changes in either direction. Opening the editor cannot access your browser tabs.

## Use real tab groups

1. Extract **LXPinEgret-Extension.zip** to a folder you will keep. Visit `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`. From source, select `extension/`. A managed browser may block this.
2. Right-click a normal web tab, add it to a tab group and give the group a unique name. Open **LXPinEgret** from the extensions menu or pin its icon to the toolbar. Reopen it after switching groups. Both interfaces start in English and remember an explicit English or 简体中文 choice locally.
3. Choose **Link shelf** to create a shelf or select an existing one. Alternatively import a list from the offline editor. A unique matching name connects automatically. Duplicate names across normal windows or saved shelves need a manual choice. For an unnamed group, supply a shelf name. The chain button changes the association.
4. **Pin current tab** adds the page to this shelf. The plus in **Shared pins** adds it to every group's row. **From pinned tabs** lets you explicitly select a browser pin in this window and a destination. Ungrouped pages can use the shared row.
5. Click a title to revisit the matching URL in this window and group. A missing page opens once in the group. In an ungrouped tab the shared row targets ungrouped tabs. Native pins, unrelated tabs and page contents are left alone. If the group changes, reopen the panel. If grouping fails after creation, check the new tab before retrying.
6. Use the arrows to reorder, the globe to move a link into the shared row, and the pencil or ellipsis for edits, removal or moving a shared link back to the current group. Removal is confirmed. Change a shelf name without renaming the browser group. Use Tab and Enter to operate controls and Escape to dismiss a dialog.

## Scope and privacy

The extension uses Manifest V3 on current desktop Chromium browsers with tab groups. The manifest sets Chrome 102 as its API floor. Only the versions in [testing](docs/testing.md) were exercised. This is a shortcut list. It never puts a native pinned tab into a group, moves an existing tab, closes tabs or restores browser sessions. A toolbar popup closes on focus loss. After restart, reload or list import, manual associations expire. Link again if names differ or collide.

- **tabs** allows reading sensitive tab metadata. The popup uses the active title and address, explicitly requested pinned candidates and same-group URL matches. Temporary active-tab access alone cannot inspect these other tabs. The browser may describe this permission as reading browsing history. No history API, background monitoring, page scripts or host permissions are used.
- **tabGroups** checks group identity, color and names across normal windows for collisions. Link lookup and opening stay in the active window.
- **storage** keeps the chosen links, names, colors and explicit language locally. Temporary group IDs use session storage and are excluded from exports. No cloud sync, telemetry, service worker, remote code or CSP changes. Opening a destination explicitly contacts that site as usual.

Only ordinary HTTP(S) URLs without embedded credentials are accepted. Browser-internal, file, private browsing and supported browsers' extension store pages are excluded. Matching uses the browser's normalized full URL, including query and fragment. Never save sensitive links. Readable exports can contain private titles, query parameters and fragments. The list has a 1 MB compact JSON limit, up to 100 groups and 100 links per row, 80 characters per group name, 120 per title and 2,048 per normalized URL. A duplicate within one row is rejected.

Local storage can depend on the file path, browser profile and privacy settings. Export before moving files, clearing data, changing versions or removing the extension. With storage blocked, use the offline editor and export before closing. Keep an earlier bundle and matching backup to revert. In 0.1.1 the list format is version 1.

## Source

Extract **LXPinEgret-Source.zip**. With Node.js 20+ run `node build.cjs` in the project folder to reproduce the root HTML from the shared extension files, then `node --test tests/core.cjs`. No installed modules are needed for these two commands. Browser tests require Playwright and existing desktop browsers. See [testing](docs/testing.md) for replay and [rights](RIGHTS.md) for attribution. Compare the SHA-256 digest of each file with SHA256SUMS.txt before use.
