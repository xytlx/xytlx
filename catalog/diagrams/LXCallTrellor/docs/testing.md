# Test record for 0.1.0

Run on 2026-12-26 with synthetic diagrams only. The tests load the local HTML directly in isolated, offline desktop browser contexts. No local server is required.

| Environment | Scope | Result |
| --- | --- | --- |
| Windows 11 build 22631, Node.js 24.22.3 | Nine core tests and standalone build | Passed |
| Windows 11, Chrome 158.0.8127.108 | Playwright 1.62.1 desktop scenarios | Passed |
| Windows 11, Edge 159.0.4402.78 | Same desktop scenarios | Passed |
| macOS | No device run | Unverified |

## Reproduction

Run these commands from the source directory. Supply an absolute path to the HTML file. Playwright must be available to Node for the last two commands, along with the respective installed desktop browsers. To include accessibility scans, set `AXE_PATH` to a trusted local copy of axe-core (tested with 4.10.3). A run without that variable reports the omission. These tools are test-only.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXCallTrellor.html>" chrome
node tests/browser.cjs "<absolute path to LXCallTrellor.html>" msedge
```

## Evidence and boundaries

- Core tests cover explicit and inferred participants, Unicode names, aliases, self-calls, leftward calls, dashed returns, exact limits, malformed input, style matching, archive validation, label escaping, long text, crossing lifelines and independent overrides.
- Browser tests change arrow properties and text, undo and redo, style a participant with the keyboard and pointer, reload language choices and reopen the downloaded project. They verify recovery after malformed content, including undoing a new document while the original draft has a syntax error. Empty documents, duplicate IDs and additional messages are exercised.
- Browser tests read downloaded SVG markup, check text escaping, and decode the downloaded 1612 × 1330 PNG to check for diagram content. The test checks for unexpected web requests and uncaught page errors. Only the explicit language preference is retained. Invalid or blocked storage falls back to English on startup.
- Layout checks cover 960, 1280 and 1440 CSS pixels. Additional 125% and 200% equivalents use desktop device metrics with reduced CSS viewport width and increased device scale, not physical OS display settings. Both languages are exercised. The English and Chinese sample states returned no axe-core violations with default rules. This is a limited automated check, not a full accessibility certification or a screen reader study.
- The screenshot in this directory shows the actual English sample in Chrome at 1440 × 900. The workflow was reviewed with synthetic data, without external user testing.
