# Test evidence for 0.1.0

Test date 2026-12-26. All manifests and folder trees were synthetic. No extension was installed or executed.

| Environment | Verification | Result |
| --- | --- | --- |
| Windows desktop, Node.js 24.22.3 | Standalone rebuild and 18 core tests | Passed |
| Windows desktop, Edge 159.0.4402.78 | Offline Playwright 1.62.1, isolated headless profiles | Passed |
| Windows desktop, Chrome 158.0.8127.108 | Same independent browser suite | Passed |
| macOS desktop | No physical or virtual Mac run | Untested |

The browser suite opens the actual local HTML. It checks English startup with a Chinese browser locale, both language directions, reopening, invalid preferences, disabled storage, sample interaction, clearing, file and folder selection, recovery after invalid input, different extensions, downgrade, long labels, pagination, filtering and keyboard operation. It checks the clipboard action's status and compares the actual Markdown download with the preview. It does not read the system clipboard. The synthetic folder's manifest is compared to its original content. HTTP requests and script errors on the main test page fail the run.

Both browsers were checked at 960, 1280 and 1440 CSS pixels. Separate temporary profiles set Chromium's desktop zoom to 125% and 200%. The test confirms device pixel ratio and CSS width on a 1440-pixel viewport, then exercises a second 960-pixel viewport at each zoom. This tests desktop layout, not physical displays or native file dialog translations.

With axe-core 4.10.3 supplied separately, the default scan reported zero violations in each browser on the English sample, Chinese open detail, export dialog, empty view and invalid-input view. Automated scans and keyboard checks do not establish full accessibility conformance. Screen readers were not tested.

## Reproduce

Use Node.js 20+ from the source root. Build and core tests use only built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
```

For the optional desktop suite, make Playwright resolvable to Node and provide an installed browser channel. Set AXE_PATH to the absolute path of a trusted local axe.min.js if accessibility scans are required. Without this variable the scans are skipped. Set PREVIEW_DIR to an existing empty capture directory only if you want three PNGs. Replace the quoted placeholder with the actual absolute path.

```sh
node tests/browser.cjs "absolute-path-to-LXSpecCedar.html" msedge
node tests/browser.cjs "absolute-path-to-LXSpecCedar.html" chrome
```

The browser test uses disposable profiles, requests clipboard writing for a synthetic summary and verifies a temporary download. No test tool is required to open the standalone file.

## Manual smoke check

Open the HTML without a network connection. The built-in comparison shows 13 changes. Switch on User-facing only for 10 changes, then select Settings for four. Expand inkpad.autoSave and confirm false becomes true. Switch languages without losing the open row. Export the four settings, inspect the summary and choose its language independently. Swap the baseline and target to see the downgrade notice.
