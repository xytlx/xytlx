# Verification for 0.1.0

Windows 11 Pro (10.0.22631), desktop Chrome 158.0.8127.108 and Microsoft Edge 159.0.4402.78 in headless mode, Node 24.22.3 and Playwright 1.62.1. Both channels passed the offline and toolbar scenarios. No macOS machine or live user account was used. The tests use synthetic inputs and isolated profiles.

## Replay

Extract both archives into separate directories. From the extracted source root use Node 20 or newer. Browser checks need a separately resolvable Playwright module, installed desktop browsers and support for the DevTools Extensions domain. Replace paths with the full paths of the actual downloaded HTML and the directory containing the extracted manifest.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "PATH_TO_HTML" chrome
node tests/browser.cjs "PATH_TO_HTML" msedge
node tests/extension.cjs "PATH_TO_EXTENSION_FOLDER" chrome
node tests/extension.cjs "PATH_TO_EXTENSION_FOLDER" msedge
```

- The nine core tests include hunk boundaries, repeated lines, no-newline markers, token joins, malformed inputs, original text reconstruction on 160 generated pairs, permissions and icon dimensions.
- The HTML test uses file URLs offline. It exercises the sample, Enter and Escape, both input formats, UTF-8 file import, malformed text, replacement protection, JSON export, initial English under a Chinese locale, language persistence, invalid preferences, blocked storage and overflow checks. Desktop widths of 960, 1280 and 1440 CSS pixels are checked at 100%, 125% and 200% using CSS zoom and corresponding effective viewport widths. These are layout simulations. With AXE_PATH set to a local axe-core script, default automated checks run on the sample, expanded Chinese view and custom comparison. Those checks passed in both channels. They do not establish complete accessibility conformance.
- The MV3 test loads the unchanged unpacked manifest into a fresh, offline profile. It uses the real browser toolbar action via DevTools, intercepts a synthetic address locally, tests a unified diff and table cells, checks a second tab, downloads a report, verifies snapshot expiry and exercises protected, empty, truncated and oversized cases. No testing grant is added to the manifest.
- Set SHOTS to an existing empty directory to capture the three review states. Test profiles remain under the test environment's temporary directory. Run only with disposable test data. Browser checks need no changes to a personal profile.

For manual review, open the example, compare the two folded lines against their expanded forms, switch to Both ends and check that the indentation line becomes foldable. Turn whitespace marks off and compare the JSON text with the original. The tests cover the documented structures and cannot guarantee compatibility with every site's rendering.
