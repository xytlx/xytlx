# Verification of 0.1.0

Tests used fictional messages in fresh browser contexts. No personal profile, MCP configuration or conversation was needed.

| Host | Browser or runtime | Evidence |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | 12 core tests and 5 adapter tests passed. The adapter was launched as a real child process. |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Offline file URL, real input and download, both languages, keyboard and layout checks passed. |
| Windows 11 | Chrome 158.0.8127.108 | Same independent offline checks passed. |
| macOS | Desktop browsers | No macOS hardware test performed. |
| Other | Node.js 20, third-party MCP clients | Targeted but not run in this pass. |

## Repeat

In the extracted source folder run the following with Node.js 20 or later.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

To test a separate extracted adapter, set `ADAPTER_DIR` to the directory containing its `main.cjs` before running the adapter tests. The core suite covers nested agent log content, exact edit strings, unsafe integers, signed and missing gaps, local date changes, both DST transitions, inclusive slices, malformed input and 20,000 messages. Process tests cover protocol negotiation, one live connection across fragmented frames, all three tools, pagination, invalid fields and methods, oversized input recovery and bilingual help.

Desktop tests require Playwright (tested with 1.62.1) available to Node and the indicated installed browser. Replace the path argument with the absolute path of the HTML to check. To add the optional audit, point `AXE_FILE` to a trusted local copy of axe-core. To capture fictional screens, set `CAPTURE_DIR` to an existing test directory.

```sh
node tests/browser.cjs "ABSOLUTE_PATH_TO_HTML" msedge
node tests/browser.cjs "ABSOLUTE_PATH_TO_HTML" chrome
```

The tests set an offline context with a Chinese locale. They exercise first launch, manual switching, invalid and unavailable storage, reopening, help, chart keys, pause threshold changes, folding, jumping, cancellation, malformed input, an untimed file, a 5,000-message file and an actual two-record download compared with the source. Browser requests and page errors are monitored. Layout checks cover desktop widths 960, 1280 and 1440 at 100%, 125% and 200% CSS zoom. These are browser rendering checks, without changing OS display scaling.

With axe-core 4.10.3 the English sample, Chinese sample, range dialog and empty state returned zero violations in each browser. This check does not establish complete accessibility conformance. Review the running interface with assistive technology for your particular setup.
