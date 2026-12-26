# Validation for 0.1.0

The test input is a synthetic seven-row parallel bus example. The tests add and edit synthetic rows, use temporary browser contexts and read only generated downloads. The application was loaded as a local file with the browser context offline.

## Results on 2026-12-26

| OS | Engine or runtime | Observed result |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | 10 core tests passed. The built-in build script regenerated the self-contained HTML. |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Playwright desktop suite passed in English and Simplified Chinese. |
| Windows 11 | Google Chrome 158.0.8127.108 | The same desktop suite passed in both languages. |
| macOS | Desktop browsers | No device test performed. |

Both browser runs used Playwright 1.62.1. No page exceptions or HTTP requests were observed. A full default axe-core 4.10.3 scan reported zero violations in each of the English example, link editor, Chinese drawing and empty state on each browser. These checks do not establish accessibility conformance. No screen reader test or usability study was performed.

The desktop layout matrix covers 960, 1280 and 1440 pixels at 100%, 1280 at 125%, and 1440 and 960 at 200%. Zoom equivalents use a reduced CSS viewport and corresponding device scale factor. The suite also checks pointer positioning at 125% CSS zoom and the editor's own view scaling. This is browser automation, without changing OS display settings or using the browser menu.

## Scenarios

- Edit the first and last cells with a pointer, keyboard and a reversed drag. Check all four states, partial clock cycles, one-cell rows, 128-cell fit, different lengths, bus span editing, double-click, edge navigation, undo and redo.
- Drag a cursor and use the boundary controls. Verify zero, reversed and end-of-row intervals, links after later edits, link deletion, restoring a cropped endpoint, time units and regenerated clocks.
- Switch languages with a selection in progress. Verify English first use under a Chinese browser locale, persistence, invalid preference fallback and unavailable storage.
- Download JSON and SVG. Read the actual downloads, parse the SVG, and reopen the JSON after starting a blank diagram. Check long Chinese labels, markup characters and an invalid UTF-8 file. Reject malformed, oversized and structurally invalid files without altering the drawing.

## Repeat

From the extracted source directory with Node.js 20 or later, run

```sh
node build.cjs
node --test tests/core.cjs
```

For desktop tests, make Playwright resolvable by Node and have the requested browser installed. Pass the full path of the HTML file to test. To include automated accessibility scans, set the AXE_PATH environment variable to a trusted local copy of axe.min.js. The optional test dependency is separate from the application.

```sh
node tests/browser.cjs "<absolute path to LXTimelineLapwing.html>" msedge
node tests/browser.cjs "<absolute path to LXTimelineLapwing.html>" chrome
```

For a quick manual check, open the HTML, choose the pointer tool, drag over cells and press X. Undo should restore the original trace. Choose two different signals in the Δt dialog, set the boundaries to 0 and 4 at 5 ns per cell, and check for 20 ns. Pin the interval, save JSON, open it again, and compare the signals and interval with the SVG.
