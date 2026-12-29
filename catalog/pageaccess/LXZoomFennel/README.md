# LXZoomFennel 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Inspect a small diagram at its natural proportions and return to the same reading position. Use the browser extension for an image on a web page or double-click the offline viewer for an image on your computer.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![The offline viewer showing a synthetic alpine landscape](docs/preview.png)

## Start with a file

Double-click **LXZoomFennel.html** in a current desktop Chrome or Edge browser. Try the landscape or choose **Samples** for the tide chart. Both are synthetic. Click **Open image**, drop one image or paste an image from the clipboard. This page cannot inspect other tabs. **Extension setup** shows the installation steps.

Use PNG, JPEG, WebP, GIF or AVIF supported by your browser, up to 32 MiB per file. The viewer draws one still frame. A failed load retains the previous image. Nothing is saved to the source file.

## Inspect a web page

1. Extract **LXZoomFennel-Extension.zip** to a folder you will keep.
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**. Choose **Load unpacked** and select the folder that directly contains `manifest.json`. In the source archive, this is the `extension` folder. Pin the extension if desired.
3. Scroll an already loaded image into view on a regular HTTP or HTTPS page. Click **LXZoomFennel** in the toolbar, then **Select an image**. Click one of the numbered frames, or use Tab and Enter.
4. Scroll over a detail to zoom, drag to pan and press **Esc** or **Back to page** to leave. If the site changes the image, close and select again.

The extension manager can disable or remove the extension. For a manual update, close the viewer, keep the previous folder, replace the unpacked files and reload the extension. Restore the earlier files and reload to roll back. This initial release has no previous settings to migrate. No store, account, server or runtime install is required. Managed browsers can prohibit loading unpacked extensions.

## Controls

| Control | Result |
| --- | --- |
| Wheel over image | Zoom around the pointer, within edge limits |
| + or − | Enlarge or reduce around the center, up to 1600% |
| 0, Home, Fit or Reset view | Center the complete image and fit the space |
| 1 or Actual size | Center at 100% using browser-reported intrinsic CSS dimensions |
| Double-click | Switch between fit and actual size |
| Drag or arrow keys | Pan when larger than the window |
| Overview, when visible | Click to move the viewport, or press Enter to center |

Zoom changes the displayed scale. It cannot create detail absent from the resource. Browser zoom and device pixel density can affect physical size. Both tools limit display to 32 million intrinsic pixels and 16,384 pixels per side. The viewer is read-only.

## Scope and privacy

- **activeTab** gives temporary access to the user-invoked tab. **scripting** checks whether that page is eligible and runs the packaged selector only on request in the main frame. **storage** keeps the chosen language locally for the popup and viewer. Querying the current tab ID does not need the broad tabs permission.
- No host list, persistent content script, background worker, tracking, remote code or image download. The selector considers ordinary visible, loaded HTML img elements in the main document. It draws the chosen element using the browser's canvas renderer without reading pixels back. It never follows higher-resolution links or processes text. A site can still observe events or changes to its own document.
- Inline SVG, live diagrams, backgrounds, canvas, frames, shadow trees, hidden or non-hit-testable images and browser-protected pages are outside scope. Layout overlays, cropping, navigation or deletion of the original focus target can prevent exact restoration. Close and select again if the document changes.
- English is the default even on a Chinese system. Choose **English** or **简体中文** without changing the image, filename or zoom. The standalone file uses local storage separately from the extension. If persistence fails, manual switching still works for the current view. Clear site data or remove the extension to clear preferences.

## Source and checks

Extract **LXZoomFennel-Source.zip**. From its top project directory, run `node build.cjs` to regenerate the single HTML file with built-in Node modules. Run `node --test tests/core.cjs tests/package.cjs` for the dependency-free checks. See [the browser procedure](docs/testing.md) for the optional test environment. **SHA256SUMS.txt** covers the HTML and both ZIP files. Compare your copy's SHA-256 with that list before use.

MIT © 2026 xytlx.
