# Local test record for 0.1.0

Tested 2026-12-27 on Windows 11 (build 22631) with Node.js 24.22.3. The runtime target is Node.js 20+. Node 20 itself and physical macOS systems were not tested.

| Desktop browser | Evidence |
| --- | --- |
| Microsoft Edge 159.0.4402.78 | Isolated offline file workflow, both languages, SVG and recipe round trip, accessibility scans and preview capture |
| Google Chrome 158.0.8127.108 | Same offline workflow and scans in a separate clean browser context |

From the source directory, run these commands with the absolute HTML file path.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXSeriesKestrel.html>" msedge
node tests/browser.cjs "<absolute path to LXSeriesKestrel.html>" chrome
```

- Eight rendering and input tests cover quoted CSV, tabular text, JSON, numeric bounds, repeated keys, shared zero, grouped columns, negative and zero values, missing points, labels, units, visibility and escaped XML.
- Three process tests cover the actual stdio child, fragmented input, version negotiation, notifications, discovery, a byte comparison of the returned SVG, ping, malformed and oversized messages, recovery, localization and one-shot rendering. A protocol test client was used. No third-party assistant was configured.
- Playwright 1.62.1 used fresh offline contexts with a Chinese browser locale. Tests included English first launch, manual switching and reload, invalid and blocked storage, keyboard entry and dismissal, sample selection, invalid input and correction, real file selection, data edits, series controls, replacement protection, clearing, downloads and reopening a recipe. The test fails on unexpected HTTP requests or page errors.
- Desktop layouts were checked at 960, 1280 and 1440 CSS pixels. Equivalent 125% and 200% desktop zoom were emulated at 1440 physical pixels via the CSS viewport and device scale factor. These are layout tests, not native browser menu zoom or operating system scaling tests.
- Optional browser test variable `AXE_PATH` points to an existing local axe-core script. Its default scan reported no violations in the English chart, Chinese chart, import error dialog and data table states in these runs. This does not certify conformance. Screen readers and other browser engines were not tested.

The editor and adapter use no third-party runtime packages. Only the browser tests need a resolvable Playwright installation and the selected installed browser.
