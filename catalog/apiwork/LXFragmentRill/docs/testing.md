# Desktop test record · 0.1.0

On 2026-12-26 the standalone file was loaded directly from disk with synthetic documents. No development server was used.

| System | Browser | Result |
| --- | --- | --- |
| Windows 11 Pro | Microsoft Edge 159.0.4402.78 | Offline workflow passed |
| Windows 11 Pro | Google Chrome 158.0.8127.108 | Offline workflow passed |
| macOS | Desktop browsers | Untested |

Node.js 24.22.3 ran 12 core tests, including a 3,000-fragment chain, diamond deduplication, disconnected cycles, duplicate definitions, nested inline fragments, escaped quotes, comments, CRLF block strings, custom arguments, malformed input and a library round trip.

Playwright 1.62.1 used fresh headless contexts, a Chinese browser locale and offline mode. The suite covers English first run, explicit language changes, reload, invalid and unavailable storage, keyboard selection, sample data, file inputs, folding, missing-reference repair, duplicate removal, line 2,802 navigation, safe text rendering, JSON recovery and exact export text. It exercises manual copy with clipboard access disabled. Automated checks do not verify the operating system clipboard. Browser download UI resources use internal schemes. The page made no external requests.

Layout checks cover 960, 1280 and 1440 CSS pixels. Additional 125% and 200% desktop zoom equivalents use a 1440 × 900 surface with adjusted CSS viewport and device pixel ratio via browser emulation. These are not physical display scaling tests. Axe-core 4.10.3 ran with default rules on the English and Chinese workspaces and a source diagnostic view. No violations were reported in those states. This does not establish full accessibility conformance or a screen reader test.

## Repeat

Run these commands in the extracted source folder with Node.js 20+.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXFragmentRill.html" msedge
node tests/browser.cjs "/absolute/path/to/LXFragmentRill.html" chrome
```

Replace the example argument with the absolute path to the standalone file. Browser tests require locally resolvable Playwright and the corresponding installed browser. Set AXE_PATH to a trusted local axe.min.js to include accessibility checks. Without it the suite reports that axe was skipped. No test packages are bundled.

For a manual check, open ProductDetails and choose AuthorInfo on the dependency list. Confirm the viewer opens shared.graphql at line 11. Switch back to Assembled and export. The output should contain one operation and five unique fragments, excluding ShippingInfo.
