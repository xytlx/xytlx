# Testing LXGridPapery 0.1.0

## Reproduce

Use Node.js 24 and the extracted source directory. The build and core suite require no external modules.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXGridPapery.html msedge
node tests/browser.cjs LXGridPapery.html chrome
```

For the browser runs, install the corresponding desktop browsers and make Playwright 1.62.1 and axe-core 4.10.3 available to Node. The HTML argument can also be an absolute path to the distribution file. The test announces when axe-core is unavailable. Only count runs reporting **including axe** as accessibility checks.

To inspect the files, set `GRID_EVIDENCE` to a new, empty directory before each run. The suite saves sample downloads and screenshots there. It overwrites files with the same names. Ordinary runs use temporary browser downloads.

## Verification record

| Operating system | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 23H2 | Edge 159.0.4402.78 | Passed offline, including axe-core |
| Windows 11 23H2 | Chrome 158.0.8127.108 | Passed offline, including axe-core |
| macOS | No device run | Untested |

The six core tests cover centered geometry, major intervals, invalid settings, units, raster limits, PDF structure and ZIP checksums. The browser suite opens the actual HTML with a local file URL in isolated headless contexts with networking disabled. It checks the sample, unit changes, rotation, ink presets, downloads, batch snapshots, removal, reset and recovery after invalid input.

Locale checks cover English on first use with a Chinese browser locale, switching in both directions, preserving edits, reloading, invalid preferences and blocked storage. Keyboard checks include Tab, Enter, Escape and arrow keys. The suite checks desktop viewports of 1440 × 960, 1280 × 800, 960 × 720 and 720 × 500 CSS pixels. The last is the effective viewport of a 1440 × 1000 desktop at 200% zoom. Automated accessibility checks covered English, Simplified Chinese, the guide, the batch panel and both languages at the smallest viewport. This is a scripted walkthrough with visual review. Screen readers and human usability studies were outside the test.

## Check the generated files

1. Inspect `print.pdf` with a PDF parser. The landscape page measures 297 × 210 mm. Its 56 vertical and 39 horizontal vector segments have 0.15 and 0.30 mm line weights. The example has 55 × 38 full cells and the first line centers are 11 mm from the left and 10 mm from the top.
2. Render with `pdftoppm -singlefile -r 254 -png print.pdf scale`. At 10 pixels per mm the image measured 2970 × 2100 pixels. A scan across ten cells spanned 501 pixels horizontally and 500 vertically, within one raster pixel of 50 mm. For a physical check, print at 100% and measure ten cells with a ruler. Printer hardware and drivers were untested.
3. The browser decodes a 96 × 64 PNG and samples alpha inside cells, on lines and in the margin. A separate canvas redraws the 3840 × 2160 board export at 25%, 50%, 100% and 200%. Each scan found 47 vertical lines with the expected five-cell pitch. Whiteboard import and interpolation depend on the target software. No third-party whiteboard was tested.
4. Open `batch.zip` with a ZIP reader. Verify the CRCs and two numbered PDF/PNG pairs. The A4 PNG is 3508 × 2480 pixels. The board PDF is 508 × 285.75 mm. The suite also compares embedded files against the original single downloads.

The distribution has no hosted service, bundled browser or runtime library. Verification is local and does not require a hosted workflow.
