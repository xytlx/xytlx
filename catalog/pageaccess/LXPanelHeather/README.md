# LXPanelHeather

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Use the keyboard to scroll a particular sidebar, table or code block without moving its neighbors. The browser extension numbers the panels currently in view. A separate offline practice page lets you try the controls with example data or your own text.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Three independent practice panels with the trail notes selected](docs/preview.png)

## Try it first

Double-click **LXPanelHeather.html** in a recent desktop Chrome or Edge. Press **3**, then **→** to reveal more columns. Press **2**, then **Page Down** to read the notes without moving the table. Press **Esc** to leave panel navigation and resume normal Tab navigation.

**Use your text** replaces the middle example with a plain-text view. Paste text or choose a local UTF-8 text file up to 256 KiB. Long lines stay intact for horizontal practice. The first and third panels remain synthetic. **Reset example** asks before discarding applied text. **Save key guide** downloads a UTF-8 TXT guide in the selected language. The guide never includes your text. **Extension setup** shows the installation steps. Double-clicking the HTML only operates this practice window.

## Use on ordinary web pages

1. Extract **LXPanelHeather-Extension.zip** into a folder you will keep. The folder must contain `manifest.json` directly. If working from source, use the `extension` directory.
2. Enter `chrome://extensions` in Chrome or `edge://extensions` in Edge. Turn on **Developer mode**, select **Load unpacked**, and select that folder. Pin LXPanelHeather if you want a permanent toolbar button. Organization policies can prevent this.
3. Visit an HTTP or HTTPS page with an independently scrolling area. Click outside any editor. Open LXPanelHeather from the toolbar and choose **Scan this page**. The popup closes and the first eligible area receives focus. The yellow frame marks the current panel. The strip shows remaining distances in CSS pixels.
4. Switch or scroll with the keys below. Use **Esc** to release focus, or reopen the popup and choose **Stop navigation**. Changes to scroll positions are intentional and remain in place.

| Key | During panel navigation |
| --- | --- |
| 1–9 | Select a numbered panel directly. The practice page has three. |
| Tab / Shift + Tab | Next / previous visible panel, including numbers above 9. Wraps at the ends. |
| Arrow keys | Scroll by 48 CSS pixels along the requested axis, clamped to the panel. |
| Page Up / Page Down | Move by about 90% of a panel. |
| Home / End | Jump to the start / end. Page and edge keys prefer the vertical axis. Horizontal-only areas use the horizontal axis. |
| R | Rescan a changed page in the extension. |
| Esc | Leave navigation. On a web page the original focus is restored if still available. |

The extension has no default global shortcut. It handles these keys only in an active session. A pointer press, new page focus outside the chosen area or a hidden tab ends the session. After a page redesign, scan again. Each temporary focus attribute is removed on switch or exit when it still has the value added by the extension.

## Scope and privacy

- **activeTab** gives the extension temporary access after you invoke the toolbar action. It uses the active tab ID. **scripting** runs local code in that tab's isolated main frame to find and control panels. No permanent hosts, background worker, registered content scripts, `tabs` permission or network services. See the [activeTab documentation](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) and [scripting API](https://developer.chrome.com/docs/extensions/reference/api/scripting).
- Detection checks layout, overflow, visibility and focus. The tool does not collect page text, field values, credentials, history or URLs for storage or transmission. Pages may observe focus, keyboard and scrolling effects. No telemetry or remote code.
- Only English and Simplified Chinese are available. English is the first-run and invalid-value fallback. An explicit choice is saved locally in each surface's own storage when possible. The practice page and extension have separate preferences. If storage fails, switching still works in the current window or popup. Your text is kept in memory. Close the practice page to discard it.
- The extension targets visible native HTML scroll containers in the main document, ordered top-to-bottom and then left-to-right. It skips the document scroller, frames, form fields, recognized editors and interactive grids. No scanning inside shadow roots. Browser pages, protected sites, extension pages, file URLs and built-in document viewers are outside scope. Hidden or partly covered panes may be missed. Scroll snapping, transformed layouts, custom scrolling, virtualized widgets, sites that replace focus, and earlier keyboard handlers may affect results. Directional boundary isolation covers handled keyboard commands, not mouse wheels or site scripts.
- For an empty result, bring a scrollable element into view and scan again. For restricted pages, switch to a normal website. If the current focus is in an editor, click a non-editable spot first. To remove, exit navigation and remove the extension on the extensions page. Refresh an affected tab if the extension was disabled mid-session.

## Version 0.1.1

Initial release with a Manifest V3 extension and offline practice page. No installation of Node.js or packages is needed for normal use. Keep the extracted folder when using the extension. To roll back a future update, exit navigation, remove the updated unpacked copy and load the retained version. The source ZIP is for inspection and development. Compare each file's SHA-256 with `SHA256SUMS.txt` before use.

## Rebuild and test

Extract **LXPanelHeather-Source.zip** and enter `LXPanelHeather-0.1.1`. Use Node.js 20+ for the built-in-only build and unit tests. The generated `LXPanelHeather.html` should match the supplied file byte for byte.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXPanelHeather.html" chrome
node tests/extension.cjs "extension" chrome
node tests/zoom.cjs "LXPanelHeather.html" "extension" chrome
```

Replace `chrome` with `msedge` for Edge. Browser tests require Playwright available to Node, installed desktop browsers and support for the CDP Extensions domain. You can pass absolute paths to the standalone file and the extracted extension folder instead. Set `AXE_PATH` to a local axe-core script for an optional accessibility scan. Tests use isolated temporary profiles and synthetic pages without connecting to a real website. See [testing details](docs/testing.md).

MIT © 2026 xytlx.
