# LXWindowShoal

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find an open web tab by title, domain, window, pin or sound, then activate it in its original window. Arrow keys let you compare matches before switching.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Offline practice with sample tabs](docs/preview.png)

## Try it offline

Double-click **LXWindowShoal.html** in a desktop browser. The exercise uses twelve fictional tabs in three windows. Type `studio`, press ↓ and then Enter. Check the confirmation and the Current marker. Esc cancels a preview. Reload the file to reset the exercise. The file cannot see your open tabs.

## Use real tabs

1. Extract **LXWindowShoal-Extension.zip** into a folder you plan to keep. From source, use the `extension` folder directly.
2. In desktop Chrome or Edge with Chromium 121 or newer, open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. The browser may show a browsing history warning for the tabs permission. Check your organization's policy on unpacked extensions.
3. Open **LXWindowShoal** from the Extensions menu or press **Alt + Shift + K** (Option for Alt on macOS). If the shortcut is unavailable, use the extension shortcuts page in the browser to assign a free one. The panel shows the suggested shortcut. **Ctrl+Tab is reserved** and cannot be taken over.

## Choose a tab

- The search field starts focused. Search terms can match different parts of a title and hostname. Select a numbered window on the left, or All. Choose **By window** for tab strip order. Filter pinned, playing or muted tabs separately.
- ↑ and ↓ wrap around the results. Clicking a row previews it. Press Enter in search or click **Switch to tab** to activate and focus. Press Esc to leave without switching. In a help dialog, Esc dismisses help first. Tab moves between controls. Use / outside search to return to it.
- **Most recent** places the current tab last so that Enter can get you back to another tab. Times come from the browser's last activation per tab. They do not measure reading time or track every window focus change. Ties use window and tab order.
- Window numbers are local to the current list. Tab numbers reflect the browser strip, including gaps for excluded tabs. The coastal illustration changes with the window. Its highlighted segment marks the selected web tab among up to 18 neighboring entries. Domain icons are drawn locally. No webpage thumbnail or favicon is fetched.
- Playing means the browser recently reported sound and the tab is unmuted. Muted takes priority. Quiet can include a silent video. These indicators do not control playback or pinning.

## Privacy and recovery

Only regular HTTP and HTTPS tabs in normal windows of the same browser profile are eligible. Private windows are disabled. Files, browser settings, extension pages, pop-up windows and other profiles are excluded. The only manifest permission is **tabs**. The browser exposes sensitive metadata such as titles and URLs through it. Access to the current tab alone cannot supply titles and domains across windows. The panel reduces URLs to hostnames and uses transient tab IDs, titles, window positions, last activation and status flags. It does not read page bodies, inject scripts, capture screens, store searches or tab records, access history, close or move tabs, or send data. Activating a discarded tab may cause the browser to reload it.

The list is a snapshot. Refresh to pick up changes. A missing or visibly changed target requires another selection. Two browser operations activate the tab and focus its window. If focus is refused, the tab may already be active. Check the destination before retrying. If there are no matches, clear filters or open an ordinary web page.

The two editions start in English. Use **English** or **简体中文** to save just that choice in local storage for the current origin. The file and extension have separate preferences. If storage is unavailable the choice lasts for that open session. An invalid preference falls back to English.

Remove the unpacked extension from the browser's Extensions page before deleting its folder. To roll back, load a verified older folder. The offline file is independent.

## Source and tests

**LXWindowShoal-Source.zip** contains the source and tests. **SHA256SUMS.txt** lists hashes of all three artifacts. In the extracted source folder run `node build.cjs` to recreate the standalone file and `node --test tests/core.cjs` for core checks. Node.js 20+ is sufficient for both. No runtime packages or network connection are needed. See [browser checks and limits](docs/testing.md) and [rights](RIGHTS.md).
