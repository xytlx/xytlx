# Desktop test record · 0.1.0

Local runs on December 27, 2026 used synthetic data and the actual standalone file over file URLs.

| Environment | Evidence |
| --- | --- |
| Windows 11 23H2 build 22631, Node.js 24.22.3 | 10 core and 4 subprocess tests passed |
| Windows 11, Chrome 158.0.8127.108 | Offline desktop replay passed |
| Windows 11, Edge 159.0.4402.78 | Offline desktop replay passed |
| macOS | No device test performed |

From the extracted source directory, run the following commands. Building, parsing and protocol tests require only Node.js 20+. The browser script also requires Playwright on the module search path and the selected desktop browser installed locally.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXMergeKestrel.html chrome
node tests/browser.cjs LXMergeKestrel.html msedge
```

The browser replay used Playwright 1.62.1 and the installed channels headlessly. Set AXE_JS to a local axe.min.js to repeat the optional axe-core checks. Version 4.10.3 reported no violations on the English start view and Chinese decision view. This does not certify accessibility. The replay exercised 960, 1280 and 1440 pixel viewports, CSS zoom at 100%, 125% and 200%, keyboard controls, language changes, persistence, storage denial and invalid preferences. It checked offline requests, sample completion, undo, drafts, plain and malformed input recovery, inert markup, UTF-8 file selection, BOM and CRLF downloads, partial choices, reloading choices, cross-checking a web decision with the CLI and rejecting stale JSON.

Core checks include mixed markers, empty sections, missing base, synthetic zdiff3 context, aligned field changes, 60 generated fixtures, rejection of invalid decisions, oversized inputs and malformed or nested blocks. Real child processes also exercised both languages, fragmented and multiple JSON messages, version negotiation, initialization, ping, discovery, both tools, invalid frames and recovery. No external assistant client or hosted service was used. Node 20 is the intended minimum, only the runtime listed above was tested.
