# Local verification · 0.1.0

Tests used synthetic examples only. The application and server have no external runtime packages.

| Operating system | Runtime or browser | Evidence |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | Core and real child-process adapter tests |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Local file, offline headless Playwright 1.62.1 |
| Windows 11 | Google Chrome 158.0.8127.108 | Local file, offline headless Playwright 1.62.1 |
| macOS | Desktop browsers | Not tested |
| Other Node versions | Node 20+ target | Not individually tested |

From the extracted source directory run

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXIndentLark.html" msedge
node tests/browser.cjs "LXIndentLark.html" chrome
~~~

The browser command accepts an absolute path to a separate release HTML file. Playwright must already be resolvable and the named browser installed. Set `LARK_ADAPTER` to the full path of an extracted `main.cjs` to exercise a separate adapter. Optional `LARK_AXE` points to a local axe-core script. Optional `LARK_SHOTS` names an existing directory for three desktop captures. Neither test library is bundled.

- Core checks include common margins, nested steps, tabs, empty targets, ambiguous anchors, mixed whitespace, protected blocks, exact CRLF/LF/CR, Unicode, size and expansion bounds. A deterministic sweep checks 180 combinations of levels, widths and separators.
- Adapter tests send actual stdin bytes, including split UTF-8 and multiple frames, initialize, notify, ping, discover, call, compare the text and structured results, and recover from invalid and oversized messages. CLI help, locale selection and one-shot conversion are checked as separate processes. No production assistant was connected.
- UI checks include a Chinese browser locale on first open, explicit language changes, reopening, invalid preferences, blocked storage, keyboard line selection, example changes, unsaved work protection, protected and oversized inputs, manual recovery, a UTF-8 upload and byte comparison of a real download. Clipboard writes are intercepted at the browser API in tests to preserve the system clipboard. The unavailable-clipboard dialog is tested separately.
- Both languages were checked at 960, 1280 and 1440 desktop pixel widths with page CSS zoom of 100%, 125% and 200%. This simulates zoom and does not change OS scaling. Local axe-core scans covered the English and Chinese samples, empty and protected states, and help dialog. Automated scans are partial accessibility evidence. The preview image shows the English sample in a 1440 × 900 desktop viewport.
- To check manually, choose the Python sample. Line 5 should be selected. The preview adds six highlighted lines before the reference. Five lines change. Copying includes only the six snippet lines, without visual dots or context. Change the level, then use Auto to restore the anchor.
