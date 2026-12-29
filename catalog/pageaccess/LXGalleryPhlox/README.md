# LXGalleryPhlox

Review the pictures in one post together, then jump back to the picture you chose. Or make a numbered PNG contact sheet from your own files offline.

[简体中文](README.zh-CN.md) · [Test guide](docs/testing.md) · [Rights](RIGHTS.md)

![An eight-image sample contact sheet](docs/preview.png)

## Your own images

1. Double-click **LXGalleryPhlox.html** in a recent desktop Chrome or Edge browser. Try the eight built-in landscape studies first.
2. Click **Open images** or drop files onto the window. Each successful import replaces the sheet. **Clear** removes the current set from the view. **Load samples** brings back the examples.
3. Choose a column count and **Export PNG**. Check the browser's downloads for one numbered sheet. It includes filenames, so check it before sharing. Original files are never written.

The first 60 files are considered in the order received. Use JPEG, PNG, WebP, GIF or AVIF supported by your browser, at most 25 MB and 40 megapixels per file. Previews are stills up to 2,048 pixels on the long side, with a shared 64-megapixel preview budget. Extremely large collections may be reduced or skipped. The contact sheet uses smaller fitted copies. If none open, the previous sheet remains available. Reloading or closing the tab discards work.

## Pictures on a web page

1. Extract **LXGalleryPhlox-Extension.zip** to a folder you will keep. Open `chrome://extensions` or `edge://extensions`, turn on **Developer mode** and click **Load unpacked**. Select the folder **containing manifest.json**. With a source checkout, select `extension/`.
2. Open a normal web page. In the browser’s extensions menu click **LXGalleryPhlox**. Click inside the desired post or section. Check the outline and use **Wider region** or **Smaller region** to adjust it. Click **Open grid**.
3. Use the arrow keys, Home or End to select a picture. Click a thumbnail or press Enter for detail. **Show on page** closes the overlay and scrolls to that source image. **Esc** returns from detail to the grid, then closes it and restores the initial focus and reading position when the page still permits it. **Pick again** changes the region. Clicking the extension again also exits.

An exclamation mark on the toolbar icon indicates that injection failed. Try an ordinary website instead of a protected browser page or a store. If the grid is empty, let images load or choose another region. Dynamic sites may remove images or move their surrounding text. Reopen the region if it changes. To uninstall, close the viewer and choose **Remove** on the extensions page.

## Scope and privacy

- The extension uses the top document only. It considers already loaded, rendered HTML images in document order, once per exact current source, up to 120. Images may be below the fold. Both intrinsic sides must be at least 32 pixels and the visible layout box at least 24 CSS pixels per side after clipping. Tiny trackers, broken images, hidden regions and many decorative icons are skipped. Size cannot identify all trackers or distinguish every decorative image.
- No automatic scrolling to load content, link traversal, hidden URL discovery, CSS backgrounds, nested frames, shadow trees, private API calls or page-image downloads. Only the loaded rendition is available. A carousel that mounts one slide at a time may yield just one picture. Page previews are painted locally, up to 2,400 pixels per side. CSS visibility checks cannot detect every custom mask or overlapping panel.
- **activeTab** gives temporary access to the invoked tab. **scripting** runs bundled code there after the toolbar action. **storage** keeps only your language choice in the extension profile. No standing website permissions, account, telemetry or runtime dependencies. The host website continues to run normally and may make its own requests.
- The HTML file runs offline without an extension or server. **Alt+/** searches its actions, **Enter** focuses a match and **Esc** returns. Both tools start in English. Click **简体中文** or **English** to switch. The file and extension keep separate local preferences. Blocked storage limits persistence.
- Only use material you have permission to view or reproduce. This independent utility does not change any site's native layout preferences.

## Build and test

Version 0.1.0. Use Node.js 22+ to run `node build.cjs` and `node --test tests/core.cjs`. The build recreates the standalone HTML and extension script from local sources. The optional desktop tests use an existing Playwright installation and Chrome or Edge. See [replay instructions](docs/testing.md). The source ZIP is for developers. Retain the previous folder to roll back a local installation. No existing image library needs migration.

[MIT license](LICENSE) © 2026 xytlx
