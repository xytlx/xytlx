# LXTokenFolioChord 0.1.0 test evidence

Test date 2026-12-26. Only original synthetic fixtures were used. No account, provider endpoint or private log was opened.

| Environment | Scope | Result |
| --- | --- | --- |
| Windows 11 Pro, Node.js 24.22.3 | Deterministic build and 14 core tests | Passed |
| Windows 11 Pro, Chrome 158.0.8127.108 | Offline local file in an isolated Playwright session | Passed |
| Windows 11 Pro, Edge 159.0.4402.78 | Offline local file in an isolated Playwright session | Passed |
| macOS | Desktop browser | Not tested |

## Repeat from the extracted source directory

Use Node.js 20 or later for the build and core suite. For the browser suite, make Playwright available to Node and have the requested desktop browser installed. The tested Playwright version was 1.62.1. Set `AXE_PATH` to a local axe-core script to include accessibility checks. Optionally set `SHOTS` to an existing empty directory to save three screenshots. Neither dependency is part of the application.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXTokenFolioChord.html" msedge
node tests/browser.cjs "/absolute/path/to/LXTokenFolioChord.html" chrome
```

Replace the quoted path with the absolute path of the offline HTML you want to test. The build overwrites only the HTML in the source root.

## Coverage

- Core tests cover duplicate and streaming assistant responses, cache splits, repeated cumulative snapshots, out-of-order times, multiple models and sessions, restarts, inherited counters, increments, missing metadata, ambiguous identities, invalid dates, daylight saving time, inclusive filters, estimates, unknown rates and CSV escaping. For example, one response with 100 ordinary input, 12 output, 20 reads and 10 writes contributes 142 tokens even across repeated files.
- Browser tests open the real HTML with network access disabled. They exercise first launch under a Chinese locale, explicit language choice and reload, invalid preferences, blocked storage, date validation, keyboard chart inspection, calendar navigation, legend changes, price edits, long names, invalid input and retry. The mixed log fixture yields 29 tokens after deduplication and 13 under the first project. The downloaded CSV contains the expected 0.000013 USD for that project at one dollar per million.
- Desktop layout checks cover widths of 960, 1280 and 1440 pixels. CSS zoom at 125% and 200% and reduced effective desktop widths exercise reflow. These are automated layout simulations, not physical display or operating system scaling tests. Wide data tables scroll inside their regions.
- axe-core 4.10.3 ran with its default rules on the overview in both languages, dates, guide, rates, ledger, failed import and long-label states. No violations were reported on these states. Keyboard checks and an accessibility tree check supplement the scan. There was no screen reader study, human usability panel or formal compliance certification.
- The preview is a real desktop screenshot using generated sample data. All dollar figures are illustrative. Provider billing and other record versions were outside the test scope.
