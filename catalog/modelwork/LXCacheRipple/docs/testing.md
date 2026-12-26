# Verification of 0.1.0

Tested on 2026-12-26 with synthetic requests in isolated desktop browser contexts, loading a local file offline.

| System | Browser | Result |
| --- | --- | --- |
| Windows 11 (22631) | Microsoft Edge 159.0.4402.78 | Passed |
| Windows 11 (22631) | Google Chrome 158.0.8127.108 | Passed |
| macOS | Desktop browsers | Untested |

Node.js 24.22.3 ran 16 passing tests covering byte offsets within Unicode, JSON escapes and whitespace, integer-like keys, key spelling and order, nested blocks, suffix edits, invalid and oversized input, file combination, counter provenance, time zones and reversed time, trial isolation, numeric-only export and license inclusion.

Playwright 1.62.1 exercised the sample, keyboard open and cancel, editing B, reverting, switching languages while editing, preference reload, invalid and unavailable storage, empty and malformed input, invalid UTF-8, JSONL and multiple JSON files, filtering identical inputs, long fields, block inspection and an actual download checked against the expected positions. The sample trial changed K-42 to K-17, moving the first difference from byte offset 566 to 875 while the original B read count remained 1,664. No HTTP or HTTPS request was observed.

Layout checks used 960, 1280 and 1440 CSS pixel widths. Additional 125% and 200% desktop zoom equivalents used a 1440-pixel width with the CSS viewport and pixel ratio adjusted together via Chromium device metrics. These are emulations. Browser menus and operating system display settings were left untouched. Axe-core 4.10.3 found no violations on the automated checkpoints including both languages, long-field inspection and the guide. This is limited coverage. No screen reader or vendor cache was tested.

## Repeat

Extract the source package. From its root run the following commands. Use Node.js 20 or newer. Build and core tests need only Node.js. For browser tests make Playwright available to Node and use an installed Edge or Chrome. Replace the HTML argument with the absolute path of the standalone file to test a separate distribution copy.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXCacheRipple.html msedge
node tests/browser.cjs LXCacheRipple.html chrome
```

To include accessibility checks set the optional environment variable `AXE_PATH` to your trusted local copy of axe.min.js. To save the three viewport captures set `SHOTS` to an existing empty output directory. No test uses an everyday browser profile or requires a live model account.
