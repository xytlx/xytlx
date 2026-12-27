# Verification of 0.1.0

Local verification on 2026-12-28 used Windows 11 (10.0.22631), Node.js 24.22.3 and installed desktop browsers in isolated Playwright contexts. Only synthetic data was used.

| Environment | Observed result |
| --- | --- |
| Windows, Chrome 158.0.8127.108 | Offline file workflow passed, no HTTP(S) page requests observed |
| Windows, Edge 159.0.4402.78 | Same workflow passed, including the English preview |
| macOS | Not tested on hardware |
| Node 20 | Target minimum, not separately exercised |

Run from a clean source extraction.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXInboxCivet.html chrome
node tests/browser.cjs LXInboxCivet.html msedge
```

Build and Node tests need no packages. For browser tests make Playwright resolvable in the test environment and install the named desktop browsers separately. To reproduce the automated accessibility scans, set AXE_JS to the local axe.min.js file before running. The test accepts an absolute release HTML path in place of the relative filename. It uses fresh offline browser sessions and does not need a client account.

- All 13 core tests passed. These cover nested, quoted and mapped imports, assignment and status, duplicate and conflicting IDs, field and size limits, untrusted source separation, required approval, repeat claims, version changes, closure, absence and reassignment.
- All 7 real-process tests passed. They exercise both help languages, CLI stdin and invalid input, interactive initialization and discovery, ping, all four tools, claim replay, malformed frames, overlong messages and recovery.
- English and Simplified Chinese sessions each list only `screen`, `prepare`, `claim` and `compare_issues`. The tests check that an MCP call to `compare` fails and that `compare_issues` succeeds in the same session. Its structured result matches CLI `compare` for the same changed issue. The CLI accepts only the original command names. The documented stdio examples were replayed in both languages. No third-party assistant client was required.
- Both desktop runs covered first use with a Chinese browser locale, keyboard access, language switching, reload, invalid or blocked storage, sample and imported issues, malformed input recovery, custom mapping, inert markup, draft editing, packet and review downloads, restoration, comparison, empty results and unsaved replacement cancellation. Layout checks used 960, 1280 and 1440 CSS-pixel widths and 100%, 125% and 200% CSS zoom. CSS zoom does not emulate every operating system scaling setting.
- Automated axe scans reported no violations on the scanned English draft, claimed packet, Chinese revision comparison and imported draft. These checks do not replace assistive technology or human usability testing.
