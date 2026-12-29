# Verification of 0.1.0

Local checks on 2026-12-29 used independent synthetic exports. No private client sessions, network service or external account was needed for any functional test.

| Platform | Runtime | Result |
| --- | --- | --- |
| Windows 11 Pro 10.0.22631 | Node.js 24.22.3 | 8 core and 2 child-process MCP tests passed |
| Windows 11 Pro | Chrome 159.0.8154.113 | Passed offline file workflow in a clean headless desktop browser |
| Windows 11 Pro | Edge 159.0.4402.78 | Passed the same offline desktop workflow |
| macOS | Desktop browsers | Not tested |

The browser driver was Playwright 1.62.1. Both browsers used a Chinese locale and a new context. The first view remained English. Checks covered switching both ways, storage after reload, invalid and unavailable storage, keyboard action search, branch selection, raw event inspection, filtering, file and pasted text import, downloads, invalid UTF-8, oversized files, markup as inert text, recovery after malformed input and reloading the sample. Network requests to HTTP and HTTPS and page exceptions were monitored. No such requests or exceptions were observed. The tests exercised a 1440 × 900 viewport and a 1024 × 768 desktop window with a 125% CSS zoom check. These checks do not certify native browser zoom or all platforms.

A supplementary Edge run used local axe instrumentation for the initial view, raw lines, import, long identifiers with pagination, and report preview. No violations were reported in the final five scans. Only that instrumented context allowed the test harness to inject the scanner. The ordinary offline workflows ran with the document security policy enabled. No screen reader or full accessibility certification was attempted.

## Reproduce

Use Node.js 22 or later. Run in the extracted source directory.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXDelegationIbis.html" chrome
node tests/browser.cjs "/absolute/path/to/LXDelegationIbis.html" msedge
```

Replace the path in both browser commands with the actual absolute path to the file. The last two commands need a resolvable Playwright module and installed Chrome and Edge channels. Use an isolated temporary directory. To check the separate adapter archive, set the environment variable IBIS_ADAPTER to the extracted main.cjs and rerun the adapter tests. No browser or test package is needed to run the adapter or rebuild the document.

Core checks cover a 2,500-level chain, out-of-order events, repeated evidence, missing parents, orphans, multiple cycles and self-links, ambiguity, reserved keys, marked opaque records, physical line numbers and limits. The adapter tests start real processes and exchange JSON-RPC messages, including initialization, discovery, both report languages, invalid calls and recovery after an oversized frame. A third-party MCP host and Node.js 22 itself were not tested.

## Manual walkthrough

Open the HTML directly. Select **Research** to compare its original task on line 2 with the follow-up on line 12 and the return on line 13. Check the skipped event on line 14. Try **Import JSONL** with a blank field, correct it with the README example, then export. Check that only three task IDs and one protected gap appear. Switch languages and confirm task data stays unchanged. Use a copy of a non-sensitive file and compare the original bytes before and after.
