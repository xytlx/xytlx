# LXLaneParcel 0.1.0 verification

Tests on 2026-12-26 used local synthetic pages and clean browser profiles on Windows 11 x64 (build 22631). The tests used Node.js 24.22.3 and Playwright 1.62.1. Neither browser was connected to a personal profile.

| System | Browser | Practice | Loaded MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

## Repeat from the source folder

The build and core checks use Node.js built-ins. For browser checks make Playwright available to Node and install the corresponding desktop browser separately. Use the extracted extension root containing manifest.json. The examples assume the standalone file and extension directory in the source tree. The same scripts accept absolute paths to separate release copies.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXLaneParcel.html chrome
node tests/browser.cjs LXLaneParcel.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

Optionally set AXE_PATH to a local axe.min.js to include accessibility checks. Version 4.10.3 was used for the recorded practice tests. LANE_SHOTS can point to an existing output folder to save the three product screenshots. Use a fresh folder for each browser.

## Coverage

- Eight core tests cover all 30 legal nonempty subsets of five pages, protected states and the last-tab rule. They also test a silent no-op, read failure, late rejection, partial recovery, resumed undo, concurrent changes and order checks on both sides.
- Practice tests run offline in a Chinese locale, check English startup, selection and language persistence, an invalid preference, unavailable storage, keyboard selection, original-order export, reset, interruption and stale destination. Layout checks cover 960, 1280 and 1440 desktop widths at 100%, 125% and 200% CSS zoom. Automated axe checks on the practice screen, Chinese view, result and install dialog found no violations. These checks do not establish full accessibility conformance.
- Extension tests use headless desktop channels and load the unpacked directory via the Chromium debugging protocol into a new temporary profile. The test invokes the same worker function registered for toolbar clicks. It operates the actual panel with Playwright. It does not automate the native browser toolbar or the developer-mode switch.
- The fixture starts with a single window, then creates two more regular windows. Ten intercepted HTTPS pages and one internal blank tab provide the test data. The test selects the fourth and second tabs, verifies that only the second and fourth are appended in that order, then checks exact reversal by tab IDs, URLs, pins and group IDs. It verifies restricted-page, pinned and grouped locks, a third window, target loss, pre-move changes and a manual reorder before undo. A deliberately rejected second call tests compensation with real browser moves on the first and recovery steps. The final target closure is a test fixture action only.
- Real private windows were not opened. Private and split-view protection use manifest or model checks. No claim is made for browser crashes, enterprise policy restrictions, arbitrary extensions acting concurrently or recovery after the panel is closed.

## Manual check

In a disposable profile load the extension folder and open two regular windows. Click the extension icon, select ordinary tabs in reverse order and inspect the numbered destination preview. Move them, then undo. Repeat and drag one destination tab before pressing undo. Confirm the tool stops and the manual order remains. Refresh the list to start again.
