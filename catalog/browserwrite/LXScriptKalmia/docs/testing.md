# Testing LXScriptKalmia 0.1.0

## Observed environment

Windows 11 23H2 (build 22631), Node.js 24.22.3, Playwright 1.62.1, axe-core 4.10.3. The two installed desktop channels ran headless with offline browser contexts and synthetic pages. No personal profile was opened.

| OS | Browser | Single file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome or Edge | Not tested | Not tested |

The eight core tests cover permissions, PNG sizes, notices, inline asset hashes, escaping and direction validation, bidirectional controls, line updates, limits and language keys.

- The local document test checks English startup under a Chinese browser locale, manual language changes, reload, invalid settings, unavailable storage, keyboard selection, sample replacement, empty and over-limit recovery, the setup dialog, original text and exact escaped downloads. Both languages were checked at widths of 960, 1280 and 1440 pixels with native browser zoom at 100%, 125% and 200%. The test verifies the reported pixel ratio and CSS viewport. No HTTP request by the standalone page was observed.
- The extension suite uses the original manifest in a new profile. It loads the unpacked directory, invokes the browser toolbar action and operates its popup through the DevTools protocol. The discussion page is fulfilled from a local fixture. It tests one paragraph at a time, mixed writing systems, adjacent edits, original attribute case and absence, inline style preservation, external direction changes, reverse selection, caret positions, an editable region, single and bulk undo, a second tab, refresh, blocked fields, frames, CSS conflicts and an internal browser page. The synthetic form produced zero input, change or submit events from the operations.
- Automated axe checks on the English and Chinese studio and a separate inspection of the Chrome action popup reported no violations in the checked views. These are limited checks. Real-user research, assistive technology testing, live websites and platform-wide accessibility certification are outside the evidence.

## Reproduce

From the extracted source directory with Node.js 20+ run the following commands. Building and core tests use only built-in modules.

```text
node build.cjs
node --test tests/core.cjs
```

For integration tests, use an environment with Playwright available to Node and both desktop channels installed. Use a test-only temporary directory and set TEMP, TMP and TMPDIR to that folder. The tests create new profiles there and leave named profiles for review. To include the optional offline axe check, point AXE_JS to an existing local axe.min.js. No downloads or running server are needed. Replace each placeholder with an absolute path.

```text
node tests/browser.cjs "<standalone HTML file>" chrome
node tests/browser.cjs "<standalone HTML file>" msedge
node tests/extension.cjs "<unpacked extension folder>" chrome
node tests/extension.cjs "<unpacked extension folder>" msedge
```

The extension test requires browser support for the developer protocol commands Extensions.loadUnpacked and Extensions.triggerAction. Its extension-debugging switch belongs only in a disposable test profile. The offline studio and ordinary extension use require no debugging switch.
