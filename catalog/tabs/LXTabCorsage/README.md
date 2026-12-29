# LXTabCorsage 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find a native tab group by name and press Enter to jump to it. Move selected tabs together, change a group's name or color, and undo the last change in this window. [简体中文](README.zh-CN.md)

![The offline practice window](docs/preview.png)

## Start in practice mode

Double-click **LXTabCorsage.html** in a recent desktop Chrome or Edge. Two sample tabs are checked. Type `Design` and press **Shift + Enter**. The Design studio count rises from two to four. Choose **Undo** to return both sample tabs. The practice page works offline and has no control over your browser tabs.

**Export plan** downloads a JSON file with practice names, colors, collapsed state, numbered sample tabs and selection. **Import plan** replaces the exercise with a valid plan. Limits are 100 KB, 200 tabs and 100 groups. Invalid files leave the exercise intact. Reloading resets practice. Save any plan you want to keep.

## Use the extension on your tabs

1. Extract **LXTabCorsage-Extension.zip** to a permanent folder. In a source checkout, use the `extension` folder directly.
2. Open `chrome://extensions` or `edge://extensions`. Enable Developer mode. Choose **Load unpacked** and select the folder containing `manifest.json`. Only load code you trust. Managed browsers may block this.
3. In the tab strip, Ctrl-click tabs to select several (Cmd-click on macOS). Use the toolbar action or **Alt + Shift + G**. If the key is busy, set the action in `chrome://extensions/shortcuts` or `edge://extensions/shortcuts`.

Use desktop Chromium with Manifest V3, native groups and session storage. The manifest requests Chrome 116 or later. Only the versions in [testing](docs/testing.md) were tested. The UI starts in English. Switch to 简体中文 at any time. Only your explicit preference is saved locally for each interface. If unavailable, storage falls back to an in-memory choice.

## Keyboard controls

With search focused, type part of a name. Use **/** from another control to return to search.

| Keys | Result |
| --- | --- |
| ↑ / ↓ | Choose a group in tab strip order |
| Enter | Expand and visit its first tab |
| Shift + Enter | Add the current selection |
| F2 | Edit the group name and color |
| Home then ← / End then → | Collapse / expand from the corresponding text boundary |
| Alt + N | Name a new group for the selected tabs |
| Esc | Clear a search or dismiss a dialog |

The arrow, group name, pencil and **Add** controls are clickable. Names may use up to 80 UTF-16 code units. Use the position and color to distinguish duplicate names. Keep a visible tab outside a group when collapsing it. The browser may dismiss the panel when the active tab changes. Reopen it for undo.

## Privacy and limits

- **tabGroups** reads group names, colors, fold state and membership context in the current window and changes native groups. Standard tab controls use identifiers, order, pin, active and selection flags. No tabs permission, host access, scripts in pages, page titles, URLs, history, site content, analytics or network requests. No automatic grouping or tab closing.
- **storage** holds one before/after record per window in browser session memory, including group names and tab IDs. The browser may sync its own native groups independently. Undo checks the current layout, restores membership and group attributes and verifies them. A recreated group can have a new ID. Order may differ and is reported. Focus, highlights, saved group identity and sync state are outside undo. Navigation can expand a group and invalidate the record.
- Deselect pinned tabs first. Shared group edits are blocked when the browser identifies them. A stale selection or layout requires refresh. Browser changes are multi-step. Concurrent changes, browser restrictions or interruptions can leave partial results. Inspect the tab strip before retrying. Undo expires on browser restart, extension reload or a conflicting layout change.

## Source and tests

**LXTabCorsage-Source.zip** contains the source and tests. **SHA256SUMS.txt** lists the artifacts. No runtime packages or CDN. From the extracted source root use Node.js 20+ to run `node build.cjs` and `node --test tests/core.cjs`. The first rebuilds the standalone file using built-ins. See [desktop tests](docs/testing.md) for Playwright commands.

Initial release. To remove the extension, disable or remove it in the browser's extension manager. Native groups remain. Keep the extracted folder if you want to reload this version.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
