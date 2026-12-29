# Test notes for 0.1.0

Test date: 2026-12-29. All fixtures are synthetic and may be shared.

| System | Browser or runtime | Outcome |
| --- | --- | --- |
| Windows 11 Pro, build 22631 | Node.js 24.22.3 | 8 core tests and 2 stdio integration tests passed |
| Windows 11 Pro, build 22631 | Chrome 158.0.8127.108 | Offline desktop workflow and print geometry passed |
| Windows 11 Pro, build 22631 | Edge 159.0.4402.78 | Offline desktop workflow and print geometry passed |
| macOS | No physical Mac testing | Unverified |

Use the unpacked source tree and Node.js 22+ for the build and unit tests. The checked-in HTML should already be usable. The build writes only the app file. Work in a copy if you have local edits.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The core suite rebuilds the HTML and compares bytes. It covers original line offsets, noncontiguous selections, blank lines, CRLF, tabs, mixed scripts, grapheme-safe wrapping, a long line crossing pages, duplicate labels, overflow, file separation at page boundaries, input limits, HTML escaping and locale key parity. The adapter suite starts a child process, negotiates MCP, lists and calls the tool in English and Chinese, checks both result forms and tests recovery after invalid and oversized messages. Set the environment variable `SEDGE_ADAPTER` to an extracted adapter directory to test that copy.

## Desktop browser checks

Playwright 1.62.1 and both installed browsers were used for testing only. Make the Playwright package resolvable from Node. A browser test requires an absolute path to the HTML as the first argument. In PowerShell from the source root, run the following commands.

```powershell
$file = (Resolve-Path ./LXPrintSedgelet.html).Path
node tests/browser.cjs $file chrome
node tests/browser.cjs $file msedge
node tests/geometry.cjs chrome
node tests/geometry.cjs msedge
```

The browser suite uses isolated, offline headless sessions with a Chinese browser locale. It checks English first use, explicit language changes, reload, invalid and unavailable storage, keyboard action search and focus return, button and switch names, file selection, line offsets, editing, undo, reordering, rejection of invalid UTF-8, invalid ranges, wrapping, zoom, file and page options, HTML and JSON downloads, reopening the exported document, network requests and browser PDF page counts. It checks desktop widths of 800, 1050 and 1440 CSS pixels. The PNG preview is a real English workspace capture at 1440 × 900.

The geometry test builds printable HTML for both paper sizes at each integer font size from 9 to 14 pt. It compares PDF page counts with the neutral page model, checks for horizontal overflow of code and numbers, and checks the last row against the footer. The fixtures include an eight-digit line number, 5,000 ASCII characters, CJK text, joined emoji, combining marks and a long label. The browser PDF checks use the CSS paper size. Physical printer margins, all possible user fonts, every Unicode sequence, screen reader behavior, third-party client limits and Node 22 itself remain unverified.

## Manual repeat

1. Double-click the app while offline. Confirm two separate sample sheets. Use Alt+/ to find “Line numbers” and press Enter. Use Space to toggle it.
2. Paste four lines starting at 50. Pick `50,52-53`, then try `49`. Check the warning, disabled exports and unchanged editor text. Restore the valid selection.
3. Add a UTF-8 file. Change between A4 and Letter, adjust size, toggle file separation, switch languages, and check that the chosen text survives.
4. Save HTML and JSON. Open the HTML and compare the page labels and lines against the JSON. Check the browser print preview using the same paper size, 100% scale, portrait, no margins or browser headers. Confirm the original files remain unchanged.
