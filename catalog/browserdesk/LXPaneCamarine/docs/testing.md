# Reproducing the checks

Release 0.1.0 was tested on Windows 11 with Node.js 24.22.3, Playwright 1.62.1, Chrome 158.0.8127.108 and Edge 159.0.4402.78. No runtime libraries are required. The browser tests need a local Playwright installation resolvable by Node, both browser channels and support for the DevTools Extensions domain.

Run from the extracted source directory. Replace the two placeholders with the absolute paths to the single file and the extracted extension folder containing manifest.json.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<reader HTML>" chrome
node tests/browser.cjs "<reader HTML>" msedge
node tests/extension.cjs "<extension folder>" chrome
node tests/extension.cjs "<extension folder>" msedge
```

## Coverage

- Core checks cover the declared permissions and icon sizes, link restrictions, inactive and private tab rejection, negative display offsets, width limits, changed positions, missing tabs, scroll math and language fallback.
- Reader checks use a local file and a Chinese browser locale offline. They cover English startup, language switching and reload, missing or invalid preferences, denied local storage, dialogs, keyboard and pointer input, linked and independent scrolling, malformed and valid UTF-8 files, pasted text, cancellation and saved text bytes. The width matrix uses 960, 1280 and 1440 pixels at CSS zoom factors of 1, 1.25 and 2. This exercises scaling inside the document. Browser menu zoom and Windows display scaling can differ. An optional PANE_AXE path to a local axe-core script enables whole-page checks. Version 4.10.3 was used on both sample languages, the setup guide and text entry.
- Extension tests load the unpacked directory in a fresh browser profile over a temporary debugging pipe. They trigger the real toolbar action and exercise the popup, service worker, storage and browser window APIs. Requests for field.test and atlas.test are served from the fictional fixtures in tests/sites.cjs while offline. The tests check rejection on an internal page, fallback from a bad setting, invalid links, origin preview, switching languages, unrelated tab isolation, a 55/45 arrangement, normal restoration with the second window kept open, and a changed window warning after closing the second window. The final check restores a maximized window and then verifies its underlying normal bounds.
- PANE_HEADED=1 enables visible extension runs. A 2560 × 1440 work area yielded widths of 1408 and 1152. In headless runs the 1440 × 900 area yielded 792 and 648. PANE_PROFILES may specify an existing parent for new test profiles. The script never selects a daily profile or deletes the test directory. Debugging is only for the isolated test browser.

The samples do not test external site availability or redirects. No macOS hardware, physical multi-monitor arrangement, assistive technology, OS window-manager refusal or forced session-storage failure was tested. Automated checks cannot establish full accessibility conformance.
