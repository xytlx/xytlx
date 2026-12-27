# Local verification for 0.1.0

## Reproduce from source

Run these commands in the extracted source root. Use Node.js 20 or later for the standalone core and stdio tests. No runtime dependencies are needed.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXLogDuplex.html>" msedge
node tests/browser.cjs "<absolute path to LXLogDuplex.html>" chrome
```

For browser checks, Playwright must be available to Node and the specified browser installed. Use the HTML from the distribution to test the exact copy. Set AXE_PATH to a local axe-core script to include the accessibility scans. DUPLEX_SHOTS can point to an existing empty screenshot directory. Set DUPLEX_ADAPTER to the extracted adapter directory to run the same process tests against the standalone adapter.

## Observations

Verified on Windows 11 x64 build 22631 with Node.js 24.22.3 and Playwright 1.62.1. Tests used synthetic fixtures only.

| Target | Result |
| --- | --- |
| Shared reconstruction engine | 19 tests passed. Covered out-of-order results and event calls, nested arguments, ID reuse, missing and conflicting evidence, bad anchors, invalid JSON, limits and source preservation. |
| Node subprocess | 5 tests passed. Covered an open pipe, line framing, split UTF-8 writes, lifecycle, discovery, tool output, CLI and recovery after bad input. The three documented request sequences returned Map 3. |
| Microsoft Edge 159.0.4402.78 on Windows | Passed the desktop file workflow and accessibility scans. |
| Google Chrome 158.0.8127.108 on Windows | Passed the desktop file workflow and accessibility scans. |

The installed desktop browsers ran headless with isolated offline contexts and a Chinese browser locale. Each run opened the file URL, selected records by keyboard, switched languages, checked persisted, invalid and unavailable preferences, recovered from a JSON syntax error, imported a file and two separate arrays, compared conflicting results, searched, checked the original and rebuilt transcript, and verified downloaded report data. Replacing unsaved work was tested by accepting and cancelling the confirmation.

Desktop layout checks used 960, 1280 and 1440 pixel window widths at 100%, 125% and 200% equivalent zoom. The test adjusts CSS viewport dimensions and device pixel ratio through the browser debugging protocol. It checks horizontal overflow with long input and both interface languages. This simulates desktop zoom without changing browser menu settings. The English preview is an actual 1440 × 900 screen capture.

axe-core 4.10.3 reported no violations in the English and Chinese sample views or the import dialog. The tests also check the accessibility tree for named navigation, the primary action and the record heading. No screen-reader study or formal accessibility certification was performed.

The minimum Node version, macOS, Safari and third-party assistant applications were not tested directly. The tests do not verify the truth of supplied logs or guarantee that flagged transcripts are valid inputs for a specific model.
