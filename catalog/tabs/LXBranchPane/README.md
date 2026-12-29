# LXBranchPane

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Trace a tab back to the page that opened it. LXBranchPane 0.1.1 shows the current window as a collapsible tree, lets you check a reported parent against your own arrangement and saves a portable view for offline reading.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![A sample forest research tree with the selected page and its source trail](docs/preview.png)

## Try the viewer

Double-click **LXBranchPane.html** in a recent desktop Chrome or Edge browser. No installation, server or network connection is required. The built-in sample uses fictional sites. Select a title, click a trail step or child, or press **/** and type part of a title. **Open snapshot** reads a file you choose. This offline page cannot inspect or activate browser tabs.

## Use live tabs

1. Extract **LXBranchPane-Extension.zip** into a folder you can keep. From a source checkout you can use the existing `extension` directory.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the directory containing `manifest.json`. Managed browsers may block this.
3. In the window you want to explore, click **LXBranchPane** in the extensions menu. This opens or reuses a dedicated tab in that window. Click a row to inspect its path. Use the arrow at the row's end or **Switch to tab** to activate a web page. Click the extension again to return.

Use the disclosure arrows to fold branches. A title search includes ancestors and temporarily reveals folded matches. Use Up and Down to move between titles, Left and Right to explore a branch and Enter to select. **Change parent** affects only the view. **Reset to original** removes that edit. If another edit would create a loop, reset the dependent link or all edits.

## What the tree means

The browser's optional `openerTabId` describes a tab relationship. Pages can navigate, relationships may disappear or change, and a missing opener gives no evidence of the original path. Multiple roots are normal. A closed parent is marked only when the pane observes its removal. If the browser assigns a new parent after that event, the view flags the change. Links outside the window and circular paths are cut. Restricted, local, unavailable and non-HTTP(S) pages appear as placeholders without a switch action.

The extension manages no browsing history. It never moves or closes tabs or writes browser opener links. It listens for changes while the pane is open. Refreshing the page itself or closing it discards the in-memory view. Use **Export** first. The in-app **Refresh** button reads the window again and retains valid edits.

## Snapshots and privacy

- **Export** saves all branches, including hidden rows, selection, folds and manual links. The JSON uses new IDs and hostnames only for web addresses. Paths, credentials, URL queries, fragments and live tab IDs are omitted. Titles are limited to 512 characters and URL-like text is reduced. Hostnames and titles can still reveal private data. Uncheck **Include page titles** if needed and inspect the file before sharing.
- The viewer accepts LXBranchPane JSON version 1 up to 16 MiB and 10,000 tabs. Malformed data, duplicate IDs or invalid manual links are rejected. Imported provenance is unverified. A snapshot cannot recreate a session or open its pages.
- The sole extension permission, **tabs**, exposes sensitive tab metadata to the extension. It is needed for titles and web addresses across the window, beyond just the active page. The extension limits its queries to the pane's window, with no host access, content injection, analytics or remote service. Private windows are disabled.
- English is the initial and fallback language. Choose English or 简体中文 in the toolbar. Only an explicit language choice is remembered locally, separately for the viewer and extension. Storage restrictions can make the choice temporary.

## Build, test or remove

The included HTML is ready to open. From the source root, use Node.js 20+ and `node build.cjs` to rebuild it from the extension assets with built-in modules. Run `node --test tests/core.cjs` for the dependency-free suite. See [test notes](docs/testing.md) for real browser checks on Windows and untested environments.

To remove the extension, first export any views you need, then remove LXBranchPane on the extensions page. Keep the previous folder and snapshot when upgrading. Re-load the previous folder to roll back. The standalone viewer can be removed by deleting its file. Downloads remain under your control.
