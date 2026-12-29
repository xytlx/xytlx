# Local verification · 0.1.0

Test date: 2026-12-29. Local Windows desktop environment, OS build 10.0.22631, Node.js 24.22.3. No macOS hardware, other operating systems, screen reader or third-party model forwarding was exercised. Node.js 22 is the minimum target, not a separately tested runtime here.

| Environment | Outcome |
| --- | --- |
| Node.js built-in test runner | 8 engine tests and 2 stdio subprocess tests passed |
| Windows, Microsoft Edge 159.0.4402.78 | Offline file launch and browser suite passed |
| Windows, Google Chrome 159.0.8154.113 | Offline file launch and browser suite passed |

## Repeat

From the source directory run the following. The first three commands require only Node. The remaining commands use a separately available Playwright package and installed desktop browsers. Pass an absolute path to the built file. These examples use PowerShell.

```powershell
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
$file = (Resolve-Path ./LXImageDunlin.html).Path
node tests/browser.cjs "$file" msedge
node tests/browser.cjs "$file" chrome
```

For a standalone adapter check, set DUNLIN_ADAPTER to the absolute directory containing the extracted main.cjs before running the adapter suite. The browser tests use temporary profiles, generated records, offline contexts, both interface languages and a Chinese system locale emulation.

## Evidence and boundaries

* The engine suite checks canonical base64, integrity, mislabeled content, malformed lines, missing data, broken containers, aggregate limits and the 100-image boundary. A separate local check compared 24 independently encoded static files, including interlaced palette PNG, progressive JPEG and lossless WebP. Three 16 MP inputs reached the scan limit and the fourth was rejected.
* The protocol suite passes line-delimited JSON-RPC to a child process, covers initialization, notifications, listing, errors, metadata, byte-equivalent replay, English and Chinese output, malformed and oversized input and recovery.
* Both browsers used the real page. Checks included sample navigation, zoom, expanded view, error correction, imported files and pasted mixed records, original image bytes, ZIP directory entries and CRC values, manifest ordering, storage failure, invalid preference, reload, language switching, operation search, focus and horizontal overflow. No HTTP requests were observed by the page test.
* A separate automated accessibility scan in Windows Chrome reported no violations on the start view, paste dialog, invalid-input view, issue list, help and action search. This does not establish full accessibility conformance.

## Manual checks

Open the page offline. Confirm **Sample**, choose the second thumbnail, zoom in and save. Press Alt + /, search for **Save image** and press Enter to focus it. Press Alt + / again and Esc to return. Switch languages and verify the same selection. Reload and check the preference. In **Paste JSON**, enter a malformed record and extract it, then reopen the draft and replace it with the README example. Verify a 3 × 2 PNG, export the ZIP and compare its manifest to the separate download. The original file must remain unchanged.
