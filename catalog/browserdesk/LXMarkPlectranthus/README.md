# LXMarkPlectranthus

[简体中文](README.zh-CN.md)

Turn one bookmark folder into an icon shelf without renaming a single bookmark. Pick symbols and colors for easy recognition, find a page by keyboard, and carry the result in a standalone HTML file.

![English sample shelf](docs/preview.png)

## Open the HTML file

1. Double-click **LXMarkPlectranthus.html** in a recent desktop Chrome or Edge. The first screen shows sample links to public sites. Choose **简体中文** at the top for Simplified Chinese.
2. In your browser’s bookmark or favorites manager, use its menu to export bookmarks to HTML. In the shelf, click **Import HTML** and select the export.
3. Select the folder next to the folder icon. Only direct bookmarks appear. Choose another folder to see its contents.

## Read a browser folder directly

For this optional route, unzip **LXMarkPlectranthus-Extension.zip** to a permanent folder. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, select **Load unpacked**, and choose the folder containing manifest.json. No store account is needed. If your browser blocks unpacked extensions, use the HTML file.

Click the extension in your toolbar or extensions menu. Choose **Choose folder**. Open the desired folder in your bookmark manager and paste its address, for example `chrome://bookmarks/?id=42`, or enter the numeric folder ID. Click **Allow & read** and approve the browser prompt. **Use bookmarks bar** requests folder 1 directly. If your browser uses another ID, use its folder address. A subfolder in the selector starts a new read after confirmation. Denial leaves the existing shelf usable.

The optional bookmarks permission allows access to all bookmarks, including editing. The tool only calls getChildren for the supplied folder. It requests permission removal after each read. If that fails, review access on the extensions page or remove the extension. Uninstalling the extension does not delete exported files. No host, page, history or tabs access is requested. The toolbar action opens the shelf in a new tab. It does not replace the browser bar.

## Work with a shelf

- Click a tile to inspect the title and full address. Same-title badges indicate the original occurrence. Double-click, press Enter on a focused tile or use **Open in new tab**. Review unfamiliar destinations first.
- Press `/`, type a title or address, and press ↓ to focus a result. Arrow keys, Home and End move the selection. Esc clears the filter. **Alt+/** searches commands. Enter focuses a command, Esc goes back.
- Pick a color and symbol. Reset restores that icon. Sort by site or title, or clear the search and move a bookmark with the two arrow buttons. Moving starts a custom order. **Folder order** restores the original view.
- Click **Export page** before closing, reloading or changing collections. Find **Bookmark-shelf.html** in your downloads. It contains all accepted links in this folder, even when filtered. Hover or focus to inspect each link. Open it directly or import it here to resume editing. Export each folder separately.

## Privacy and limits

All symbols are local. No network requests for icons, telemetry, sync or remote code. Opening a destination contacts that site normally. Only a manually chosen language is remembered, subject to browser storage. Work stays in the current tab. Exported HTML is plain text and may contain private URLs or query parameters. Keep the file safe.

Use a standard UTF-8 Netscape bookmark HTML export up to 8 MiB, 2,500 links, 1,000 folders including the root and 64 nested lists. The extension reads at most 2,500 direct entries. Only absolute HTTP(S) links without embedded credentials are accepted. Titles over 512 characters, URLs over 4,096 characters and unsupported links are skipped. Folder paths are limited to 2,048 characters. This is a launcher, not a full backup. Keep your original file. An unusually large portable page may exceed the 8 MiB export limit.

## Build and test

Version 0.1.0. No runtime dependencies. Run `node build.cjs` with Node 22+ to rebuild the HTML and `node --test tests/core.cjs` for the built-in tests. See [browser tests and limitations](docs/testing.md) and [rights](RIGHTS.md). MIT © 2026 xytlx.
