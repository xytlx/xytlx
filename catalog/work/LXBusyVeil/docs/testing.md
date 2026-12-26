# Testing LXBusyVeil 0.1.0

## Rebuild

Use Node.js 24 with full internationalization data. Run these commands at the top of the extracted source tree.

```sh
node --test tests/core.cjs
node build.cjs
```

The build reads `src/`, `icon.svg` and `LICENSE` and writes `LXBusyVeil.html` with LF endings. It has no package installation step. Compare the rebuilt file's SHA-256 with the HTML entry in `SHA256SUMS.txt`. Check the original source ZIP against its own entry separately. PowerShell provides `Get-FileHash -Algorithm SHA256`. On macOS use `shasum -a 256`.

## Browser checks

Use installed Chrome and Edge with the Node module `playwright` on the module search path. For a full run, also make `axe-core` available or set `AXE_PATH` to a trusted local copy of `axe.min.js`. Without it the suite explicitly reports skipped accessibility scans. No test package is part of the standalone file.

```sh
node tests/browser.cjs "LXBusyVeil.html" msedge
node tests/browser.cjs "LXBusyVeil.html" chrome
```

An absolute path to the release HTML also works. Use a disposable context and synthetic inputs only. The test uses local file navigation with networking disabled, checks for HTTP requests and page errors, and cleans up browser downloads when the context closes.

- Verify first launch in a Chinese browser locale, explicit language selection, reload, invalid preferences and blocked storage. Switch languages with a calendar loaded.
- Check the example, clear during a read, file picker, drop, overlapping calendars, folds inside UTF-8 characters, a time zone change, midnight, empty results, range boundaries and recovery after a rejected batch.
- Export via keyboard. Check the fixed filename, PNG signature and chunk sequence. Decode the download and compare its pixels to the on-screen canvas. Replace synthetic names, address, meeting link and filename while keeping times constant. Require byte-identical output within the same browser run.
- Inspect English and Simplified Chinese layouts at 960, 1280 and 1440 CSS pixels, then 720 × 500 CSS pixels. A separate context uses that reduced viewport with a scale factor of two. This is an equivalent layout check for 200% zoom on a 1440 × 1000 display.
- Inspect the accessible names, help dialog, keyboard paths, contrast and focus indicators. Automated checks do not certify accessibility or replace assistive-technology testing.

## Local test matrix

| System | Browser | Coverage |
| --- | --- | --- |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Offline workflow and axe-core in both languages |
| Windows 11, build 22631 | Chrome 158.0.8127.108 | Offline workflow and axe-core in both languages |
| macOS | Desktop browsers | Untested |

Test tools used for 0.1.0 were Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Core tests include unsupported recurrence rules, explicit changes and cancellations, interval merging, floating and all-day events, clock changes and bounded input. These tests cover the documented subset, not general iCalendar conformance.
