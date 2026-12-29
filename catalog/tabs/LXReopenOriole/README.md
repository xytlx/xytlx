# LXReopenOriole

Find a recently closed tab by title or URL, inspect all pages in a closed window and restore just the session you meant to reopen. An offline companion lets you select individual pages from a snapshot and save a list.

[简体中文](README.zh-CN.md) · 0.1.0 · [MIT](LICENSE)

![Offline workspace with sample sessions](docs/preview.png)

## Restore a tab or window

1. Extract **LXReopenOriole-Extension.zip** to a folder you can keep. In desktop Chrome open `chrome://extensions`. In Edge open `edge://extensions`. Enable developer mode and choose **Load unpacked**. Select the folder containing `manifest.json`. With the source archive, select the `extension` folder.
2. Click **LXReopenOriole** in the browser's Extensions menu. The toolbar action opens a workspace tab. Search by title or URL, or choose **Tabs** or **Windows**. A match inside a window shows the full window.
3. Pick a record, check its URLs, then choose **Restore tab** or **Restore window**. A window restores as a unit. If any exact URL is already open, confirm or cancel. **Refresh** updates the list after more closures.

The browser controls the available history. The [sessions API](https://developer.chrome.com/docs/extensions/reference/api/sessions) supplies at most 25 recent entries. The extension checks the ID, type, time and ordered URLs again before calling restore with that ID. If a record expires, refresh. If the browser cannot confirm success, check your open tabs first. There is no automatic retry or fallback to the latest session. Close a restored tab or window normally to undo opening it. Restoring may load the original sites.

Only complete HTTP(S) sessions without embedded credentials are eligible. Internal pages, missing IDs and incomplete windows cannot be restored here. An ineligible URL blocks the entire window. Status reflects the most recent check. There is no synced-device, private-window or archived-tab recovery. This tool cannot recover history the browser has discarded.

## Make a list offline

Double-click **LXReopenOriole.html** in a current desktop browser. Start with the labeled sample or choose **Import snapshot**. Check individual pages across searches, then **Review list** and **Save URLs (.txt)** or **Save JSON**. Text contains one original URL per line. JSON is a list of title and URL pairs. Both follow snapshot order and preserve duplicates. Changing filters keeps selections. **Clear** removes all selections. Use **Alt+/** to find an action, Enter to focus it and Esc to return.

To bring your own data, use **Save snapshot** in the extension. The dialog shows how many sessions qualify. The snapshot includes all complete web sessions, even hidden matches. It omits unsupported sessions and session IDs. You can also create a UTF-8 JSON file like this.

```json
[
  {"tab":{"title":"Map","url":"https://map.example/"}},
  {"window":{"tabs":[
    {"title":"Tides","url":"https://tides.example/"},
    {"title":"Harbor","url":"https://harbor.example/","open":true}
  ]}}
]
```

An object with a `sessions` array also works. Optional `lastModified` on each entry is Unix time in seconds. The optional `open` flag marks a page open at capture. Limits are 2 MiB, 500 entries and 1,000 pages. Use HTTP(S) URLs without whitespace or embedded credentials. Invalid imports keep your current work. The offline page cannot read the browser's history or restore IDs. For another import, save a snapshot. The selected list is for reuse as text or data.

## Privacy and requirements

- The local MV3 extension uses `sessions` to inspect and restore recent entries and `tabs` to read titles and compare URLs with open tabs. No site permissions, page scripts, background history tracking or remote services. The worker handles toolbar clicks.
- Both views use local memory for session data and save only an explicit language preference. English is the default. Switch to 简体中文 in the header. With storage blocked, switching still works until reload. Exported files can include sensitive titles, query parameters and fragments. Keep them private. Downloads follow browser settings.
- Neither view needs a server, sign-in or runtime installation. Use recent desktop Chrome or Edge. Browser policy may prevent loading unpacked extensions. Remove the extension from the extensions page to uninstall. Keep any exports separately. This is the first release.

## Development

Use Node.js 22+ to run `node build.cjs` and `node --test tests/core.cjs` from the source root. Building uses the extension's local assets and produces the single HTML file. Browser tests separately require Playwright and installed browsers. See [test instructions and evidence](docs/testing.md) and [rights](RIGHTS.md).
