# Testing 0.1.0

Local desktop verification on Windows 11 Pro 10.0.22631 with Node.js 24.22.3. The target runtime is Node 20+. Node 20, macOS hardware, hosted boards and individual third-party MCP clients were not tested.

| Surface | Observed result |
| --- | --- |
| Node core | 8 tests passed. Five event types, conditional arbitration, immutable replay, ties, disabled rules, successive writes, repeated input, limits, loop stop, CSV quoting, versioned input and baseline traces. |
| Node CLI and MCP | 6 tests passed. Real processes, duplex stdin/stdout, split UTF-8, CRLF, version negotiation, discovery, bilingual help, a two-issue conflict, invalid frames, overflow and recovery. |
| Windows Edge 159.0.4402.78 | Isolated offline file run passed. No axe violations reported on the four scanned views. |
| Windows Chrome 158.0.8127.108 | Isolated offline file run passed. No axe violations reported on the four scanned views. |

Both browser runs used a Chinese locale with an English first launch. They covered language persistence, invalid values and disabled storage, keyboard activation, example replay, rule edits and reordering, trace comparison, baseline restore, invalid JSON, CSV import, literal HTML-like titles, project/rule/report downloads and an empty ruleset. The saved output was parsed and checked against the shared engine. No HTTP(S) page requests were observed.

The layout checks use 960, 1280 and 1440 desktop widths at 100% plus 125% and 200% effective layout zoom by shrinking the CSS viewport. This exercises reflow without changing browser preferences. It is not an OS scaling or physical display test. Automated axe checks covered the board, rule editor, comparison and invalid-import dialog. They do not establish full accessibility conformance.

## Repeat

Run in the extracted source directory.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXLabelFieldfare.html" chrome
node tests/browser.cjs "LXLabelFieldfare.html" msedge
```

For browser tests, make Playwright available to Node and provide the matching installed desktop browsers. Use the absolute path to a distribution HTML file instead of the relative path to test that copy. Set AXE_PATH to a local axe.min.js for the accessibility scans. Without it the functional assertions still run. Optional CAPTURE_DIR names an existing folder for three PNG captures. The tests use isolated browser contexts and synthetic data. Node unit and adapter tests do not require Playwright.

Manual smoke check: issue 142 starts in Queue. A priority tie moves it to Active. Raising R02 to 95 puts it back in Queue. Issue 144 has a separate loop. In the example project the initial counts are five moves, three conflicts and one loop. No live project is contacted.
