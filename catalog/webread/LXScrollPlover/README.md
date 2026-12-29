# LXScrollPlover

[简体中文](README.zh-CN.md) · 0.1.0 · Desktop Chrome and Edge · Manifest V3

Capture a web page or one scrolling panel, inspect each join and save a cropped PNG. Processing stays in your browser.

## Install

1. Keep **LXScrollPlover.html** and **LXScrollPlover-Extension.zip** together. Open the HTML guide locally. Extract the extension ZIP to a permanent folder.
2. Enter `chrome://extensions/` or `edge://extensions/` in the address bar and enable **Developer mode**.
3. Choose **Load unpacked** and select the extracted folder containing `manifest.json`. Pin the extension if desired. From a source checkout, select `extension/` instead.

The source ZIP is for development. A managed browser may block sideloading. Use a current desktop browser with JSON modules and Uint8Array.fromBase64. No store, account, server or additional runtime is required.

## Capture

- On a regular HTTP(S) page choose LXScrollPlover, then **Capture full page**. For a nested area choose **Select a scrolling panel**. Click a fully visible panel or use Tab, Shift+Tab and Enter.
- Stay on that tab. Press Esc to cancel. If the page grows, the window changes or another tab becomes active, retry after the page settles. Check the original position on dynamic sites.
- In the preview, click the overview or use the join arrows. Use **Drag to crop** or enter Left, Top, Width and Height in physical pixels. Undo or Reset recovers the previous selection or full image.
- Choose **Save PNG**. For long images choose and save each numbered part separately. Check your browser's Downloads. Closing or refreshing the preview discards the session.

English is the default. Choose 简体中文 in the header. The extension and the standalone guide remember their own choices locally. If storage is blocked, changes work in the current view.

## Scope and privacy

Only `activeTab` and `scripting` are requested. Capture uses the current top-level document and the visible horizontal slice. No persistent host permissions or network service. Scrolling may itself load page resources. Only share material you have permission to use. See [Rights and privacy](RIGHTS.md).

A typical fixed top bar appears once, fixed footers at the end, and sticky content in its normal flow. Animated overlays, transformed or clipped controls, virtualized lists, embedded frames, pages with scroll-driven effects and layouts that change during capture may fail or produce incomplete results. Browser pages and extension stores restrict capture. Check joins before sharing.

Limits are 8,192 px wide, 120,000 px high, 96 million total pixels and about 240 frames. Output parts are at most 8,192 rows and 16,777,216 pixels each. Memory pressure may lower practical limits. Zoom out or choose a smaller panel.

## Update, remove and build

Save open work before updating. Keep the previous folder, remove the old extension and load the new one. Reverse these steps to roll back. Removing an extension may clear preferences. Existing downloads remain separate.

Use `python -B build.py OUT` with an empty output folder. In a clean Git checkout add `--source` to include a Git archive. See [Testing](docs/testing.md). First release. [MIT](LICENSE).
