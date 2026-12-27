# Testing 0.1.0

Local verification on 2026-12-27 used Windows 11 Pro build 22631, Node.js 24.22.3, Playwright 1.62.1 and the installed desktop channels in isolated headless contexts.

| OS | Browser | Observed results |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Offline file launch, interaction and layout suite passed |
| Windows 11 | Chrome 158.0.8127.108 | Offline file launch, interaction and layout suite passed |
| macOS | No browser run | Unverified |

No manual screen-reader test, physical macOS session, native browser zoom test, Node 20 runtime run or third-party client installation was performed. Accessibility checks cover the exercised views and cannot certify conformance.

## Reproduce from the source root

Use Node 20+ for the build, core and subprocess checks. The browser checks additionally require an available Playwright module and the named installed browsers. Set AXE_JS to the path of an existing local axe-core script for the optional automated audits. Use a writable isolated temporary directory. No browser profile or add-on installation is required.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute-path-to-LXMoveRaintree.html>" msedge
node tests/browser.cjs "<absolute-path-to-LXMoveRaintree.html>" chrome
```

- 14 core tests cover collisions, case-sensitive reservations, copy ambiguity, thresholds, manual decisions, rejects, malformed inputs, UTF-16 limits, a 60 × 60 duplicate set, exact line reconstruction and CSV safety.
- 8 adapter tests launch actual child processes. They exercise both languages, CLI, fragmented UTF-8, protocol negotiation, discovery, ping, decision output, untrusted inputs, error replies and continued operation.
- The offline file tests exercise synthetic snapshots, pasted JSON, real file inputs and a temporary folder tree, keyboard language selection, persistence, invalid and blocked storage, failed import recovery, choosing a duplicate, rejecting, undoing, protecting work, blank text, long Chinese paths, same paths, markup as plain text and all three downloaded reports. The tests assert zero page HTTP requests. The example contains no personal data.
- Desktop widths were 960, 1280 and 1440 CSS pixels. Additional 125% and 200% checks use CSS zoom at 1440. Both languages were exercised. Automated axe-core runs found zero violations in the English start, Chinese confirmation, invalid input and imported result views in both browsers.

No runtime packages or online workflows are required. The bundled comparison example can be repeated with the CLI instructions in the adapter directory.
