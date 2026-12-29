# LXPaneCamarine

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep a reference beside the page you are reading. The extension opens a link in a second browser window and lets you restore the first window when you finish. A separate, offline reader pairs two texts with linked scrolling.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Offline reader with two fictional coastal readings](docs/preview.png)

## Two ways to start

**For text**, double-click `LXPaneCamarine.html` in a current desktop Chrome or Edge browser. Try the samples, or choose **Add text** on each side to paste text or open a UTF-8 .txt or .md file. Select **Use text**. Drag the divider or focus it and use the arrow keys. **Sync scroll** links relative progress, so related paragraphs may still need manual alignment. Turn it off to read independently. **Reset layout** resets the font size and widths. Use the download button above each page to save plain text before closing.

**For live pages**, extract `LXPaneCamarine-Extension.zip` into a folder you will keep. In desktop Chrome or Edge, visit `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the folder containing manifest.json. From source, select the extension folder. Managed browsers may prohibit local extensions. No account or developer tools are needed for the reader.

1. On a regular web page, click **LXPaneCamarine** in the extensions menu or toolbar. Pin it for quicker access.
2. Paste the full HTTP or HTTPS link for the right window. Check the displayed origin, choose the widths and click **Open side by side**. Enter also works in the link field.
3. When done, open the tool in either paired window and choose **Restore original window**. The right window stays open. Close it yourself when ready.

## What changes

The original window moves as a unit, including any other tabs. No tabs are transferred or closed. The second window is independent. This does not create a native split tab or synchronize live sites. Only one pair is managed at a time. The target link opens normally, including its ordinary network requests, browser cookies and possible redirects. Preview shows the initial destination only.

Start from a normal or maximized non-private web window. Internal pages, files, links with embedded credentials and non-web schemes are excluded. Use a work area at least 840 × 420 in browser coordinates. The requested range is 40–60% for the left window, with a 420-unit minimum per window. Display scaling, window manager constraints and browser minimum sizes may affect the result.

Restore before restarting the browser or disabling, reloading or updating the extension. Closing the right window first is fine. If you move or resize the original, review the warning and choose whether to restore or keep your layout. If the original tab closes or moves to another window, clear the saved session and adjust the windows manually. **Keep layout and end session** discards the stored position. To uninstall, restore first and choose **Remove** on the extensions page.

## Local data and permissions

- `activeTab` allows a temporary check of the invoked page URL and the source tab. No page script, permanent host permission, history access or keyboard shortcut is requested.
- `storage` remembers the explicitly selected interface language locally. Session storage holds temporary window and tab IDs, geometry, state, split ratio and a session identifier. It contains no page bodies or links. If a snapshot cannot be saved, the tool will not start the split.
- The separate reader works without internet access. Its documents stay in memory. Files must be UTF-8, up to 1 MiB and 500,000 UTF-16 units per input. Markdown is shown as text. Textarea line endings may normalize to LF. Saved copies are UTF-8 text. The original file is never rewritten.
- Each entry starts in English and has a Simplified Chinese switch. Only interface text and built-in samples change language. Explicit choices are remembered independently when browser storage is available. No analytics, remote assets, account, service or runtime dependency.

## Source and checks

The source ZIP contains the development files and the generated HTML. With Node.js 20 or newer, run `node build.cjs` at the source root to rebuild the same HTML from the reader, shared logic, icon and license. Run `node --test tests/core.cjs` with Node alone. Browser tests require Playwright and installed desktop browsers. See [test procedure and limits](docs/testing.md) and [rights](RIGHTS.md).
