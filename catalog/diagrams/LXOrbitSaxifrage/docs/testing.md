# Test record · 0.1.0

2026-12-29. Tested locally on Windows 11 (10.0.22631), Node.js 24.22.3. The adapter and browser share the same computation module. The page was opened over file URLs in fresh offline Playwright contexts with a Chinese locale.

| Target | Observed |
| --- | --- |
| Windows · Chrome 159.0.8154.113 | Desktop workflow passed. The English preview is a 1440 × 900 screenshot. |
| Windows · Edge 159.0.4402.78 | The same desktop workflow passed. |
| Node.js | Six computation tests and two stdio session tests passed. |
| macOS | No hardware test performed. |
| Node.js 22 | Minimum supported target, not tested directly. |

## Replay

Use Node.js 22 or later and run these commands from the source directory. Only browser tests need Playwright resolvable by Node and installed desktop channels. A current Playwright version with locator.ariaSnapshot is needed. Set the HTML argument to the absolute location of the file being tested.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute-path-to-LXOrbitSaxifrage.html>" msedge
node tests/browser.cjs "<absolute-path-to-LXOrbitSaxifrage.html>" chrome
```

The build uses built-in modules. Rebuilding produced identical bytes. To test an extracted adapter, set the process environment variable ORBIT_ADAPTER to the directory containing main.cjs before running its tests. The browser test optionally writes three screenshots into an existing directory specified by ORBIT_SHOTS.

The core checks include parallel and reverse edges, cycles, one-node loops, an inclusive threshold, visible balances, decimals, BOM and quoted fields, malformed records, output escaping, formula prefixes, 200 rows and 32 nodes. The service tests start real subprocesses. They exercise initialization, listing, ping, English and Chinese calls, malformed JSON, a large line, invalid arguments and recovery.

The browser run checked English first use, explicit preference persistence, invalid and unavailable storage, keyboard search with Enter and Escape, action names, file upload, paste, failure recovery, editing, undo, rotation, filters, empty results, removal, SVG parsing, CSV and TSV contents. Desktop checks included widths 1440, 1280, 1024 and 840, plus dialog access at CSS zoom 125%. No HTTP(S) requests or page script errors were observed. The accessibility snapshot and keyboard checks do not constitute a screen reader or WCAG certification.

## Manual check

1. Disconnect networking, open the HTML and verify that the example shows ten flows totaling 358. Switch languages and inspect the original labels.
2. Import `A,B,0`. Verify that a row-specific error appears. Paste the four data rows from the README, apply and confirm total 10 and B net +4.
3. Filter to self-loops. Confirm one flow, value 4, and zero net. Clear the filters, change one value, undo and compare the downloaded SVG and CSV to the current view. Open the SVG in a vector editor for further editing.
4. Run the terminal smoke test in the adapter guide to check a separate stdio client. No third-party host integration was assumed.
