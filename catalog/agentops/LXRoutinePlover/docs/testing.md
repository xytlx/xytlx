# Testing 0.1.0

Local checks on 2026-12-29 used Windows 11 build 22631, Node.js 24.22.3, Playwright 1.62.1, Chrome 159.0.8154.113 and Microsoft Edge 159.0.4402.78. Both desktop browser channels ran headless with an isolated offline context. macOS, Safari, assistive hardware, live third-party calendar imports and hosted agent services were not tested. The minimum supported Node version is 22. The execution environment used Node 24.

Run from the source directory. The first three commands need only Node.js. Browser tests additionally require Playwright available to Node and the selected browser installed. Replace the quoted placeholder with the absolute path of the HTML under test.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/LXRoutinePlover.html" chrome
node tests/browser.cjs "/absolute/path/LXRoutinePlover.html" msedge
```

- Nine core tests passed. They exercise recurrence anchors and leap dates, coverage and transfer chains, nested and adjacent intervals, substitution, missed shifts, malformed input, row limits, CSV escaping, ICS line folding and distinct team IDs.
- Two tests launched the actual stdio service. They checked initialization, discovery, Chinese plan output, English CSV, calendar output, unknown tools, malformed JSON, oversized input and recovery. Set PLOVER_ADAPTER to an absolute extracted main.cjs path to test an alternate copy.
- Both browser runs passed, including an English start under a Chinese locale, language changes while editing, a saved preference, invalid and inaccessible storage, Alt+/ search, focus and Escape, blank and sample plans, date ranges, manual leave and transfers, skip and reassignment, invalid inputs, deletion with undo, file import and actual JSON/ICS/CSV downloads. The tests check for unexpected network requests and page errors. Layout checks include 1440 × 1000 and a 990 × 720 desktop window. The screenshot shows fictional data.
- Optional AXE_JS points to a local axe-core script. Version 4.10.3 reported no violations for the tested English and Chinese initial views with tags wcag2a, wcag2aa and wcag21aa. These automated checks do not establish full accessibility conformance.

## Manual smoke test

Open the standalone HTML from a folder with spaces. In the sample, check 29 duties, 28 assigned, four flagged. On January 6 the queue and review overlap. Reassign the queue to a new name for that date. Two flags remain. Undo and verify that the count returns to four. Try invalid CSV and check that the original roster remains. Change language, download JSON, reopen it from the plan menu and compare dates and names. Open CSV as UTF-8 text and confirm a row per duty. Confirm that ICS contains 29 VEVENT blocks after undo. Inspect the warnings before sharing.
