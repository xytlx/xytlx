# LXTraceCanoe 0.1.0 verification

Local run on 2026-12-26, Windows 11 Pro build 22631. Node.js 24.22.3, Playwright 1.62.1. The HTML was opened through a local file URL in isolated, offline browser contexts with a Simplified Chinese browser locale. All logs were synthetic.

| Environment | Coverage | Result |
| --- | --- | --- |
| Windows 11 · Microsoft Edge 159.0.4402.78 | Desktop UI and download suite | Passed |
| Windows 11 · Google Chrome 158.0.8127.108 | Desktop UI and download suite | Passed |
| Node.js | 14 core tests | Passed |
| macOS · desktop browsers | No native environment used | Untested |

The core suite checks concurrent and reversed results, same-named files, retries, exact ID scope and conflicts, multiple blocks per line, malformed input, fake requests inside user content, ignored reasoning, structured patch headers and moves, explicit denials, unknown commands, discarded URLs, input limits and export field exclusions.

The browser suite switches both languages, reopens with a saved setting, tests invalid and unavailable storage, filters paths and outcomes, selects a river point, expands by keyboard, checks long paths and six-digit line numbers, pages through calls, imports pasted and selected files, recovers after invalid input, and reads an actual redacted JSON download. It checks page width at 960, 1280 and 1440 pixels with 100%, 125% and 200% CSS zoom. CSS zoom exercises layout under magnification. Operating system scaling and browser toolbar zoom were not independently tested.

Axe-core 4.10.3 reported zero violations on the English first view, Chinese expanded call, paste dialog and export dialog in each browser. Automated checks and keyboard walkthroughs do not establish full accessibility conformance. No screen reader or live end-user study was performed. No external requests from the app were seen.

## Repeat locally

Run from the extracted source root with Node.js 20 or newer. The first two commands need only Node built-ins. The browser commands need a resolvable Playwright installation plus the chosen installed browser. Replace the quoted argument with the absolute path of the HTML being checked.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXTraceCanoe.html" msedge
node tests/browser.cjs "/absolute/path/to/LXTraceCanoe.html" chrome
```

For the optional accessibility checks set `TRACE_AXE` to a trusted local copy of axe.min.js. To capture the three sample views set `TRACE_SHOTS` to a dedicated existing directory. The test writes `en.png`, `action.png` and `zh.png` there. Omit it to avoid writing screenshots. No tools are installed or fetched by the test.

For a quick manual check, choose the first path, expand the denied edit and verify request line 33 and result line 34. Switch languages, then reset the filters. Open Unknown to inspect the two indirect calls. Export the sample. The downloaded report should contain 24 calls with no literal file paths.
