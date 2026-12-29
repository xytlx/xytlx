# Test evidence · 0.1.0

Local runs on 2026-12-29 used Windows 11 (10.0.22631), Node.js 24.22.3 and the installed desktop browser channels. No macOS device, screen reader, external MCP client or independent HAR viewer was tested. Node.js 22 is the targeted minimum. These checks are not a certification of accessibility or interoperability with every reader.

| Run | Observed result |
| --- | --- |
| Core, 8 tests | Passed. Mixed JSONL, source line numbers, syntax errors, truncated array, repeated headers, credentials, bare query tokens, hidden and opted-in bodies, dates, zero and aggregate durations, measured phases, limits and invalid fields. |
| Adapter, 2 tests | Passed. Real child processes completed initialization, tool discovery, bilingual calls, invalid messages, size limits and recovery. |
| Chrome 159.0.8154.113 | Passed offline browser flow. Zero observed HTTP(S) requests and no page errors. |
| Edge 159.0.4402.78 | Passed the same offline browser flow. Zero observed HTTP(S) requests and no page errors. |

Each browser run opens the local file in a fresh context using a Chinese locale. It checks English startup, the accessibility tree, command search and keyboard focus, locale persistence and failure fallback, editor cancellation, sample selection, header inspection, filtering, malformed data, redaction reset on new input and real file downloads. The checks include a 1440 × 900 desktop viewport, 1024 × 768 with a 1.25 CSS zoom check and a dark theme switch.

## Repeat from the source directory

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXHarCelandine.html" chrome
node tests/browser.cjs "/absolute/path/to/LXHarCelandine.html" msedge
```

The first three commands use only Node.js built-ins. The browser checks require Playwright available to Node and both installed browsers. Set LXHC_ADAPTER to an extracted adapter directory to exercise that copy of the service. Paths with spaces should be quoted.

## Manual check

1. Disconnect from the network and open the HTML. The sample has 12 rows, 10 ready entries and 2 omissions. Inspect the 404 response and the striped rows. Switch language and check that the selection stays in place.
2. Paste the two JSONL records from the README. Check the skipped line and download both files. The HAR should contain one GET. The report should identify the missing start on line 2. Add an actual timestamp to that record in the draft and check again.
3. Test with harmless sample body strings. Check that they are absent from the HAR by default, present only after opting in and absent from the report. Editing text must turn the option off. Close and reopen the page to confirm only the explicit language preference survives when local storage works.
4. Review any archive before sharing. The source file should remain untouched. Delete downloaded test files when you no longer need them.
