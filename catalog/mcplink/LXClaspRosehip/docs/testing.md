# Local checks for 0.1.0

The desktop runs used Windows 11 build 22631, Node.js 24.22.3, Playwright 1.62.1, Microsoft Edge 159.0.4402.78 and Google Chrome 158.0.8127.108 in separate headless sessions. No macOS device, live third-party assistant, mobile platform, screen reader or physical user study was involved. The declared Node baseline is 20. No separate Node 20 runtime was tested.

## Reproduce

From an extracted source folder with Node.js on PATH, run the following.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "absolute path to LXClaspRosehip.html" msedge
node tests/browser.cjs "absolute path to LXClaspRosehip.html" chrome
```

Replace the quoted placeholder with the actual file path. Browser checks require Playwright available to Node and the named desktop browser installed. For the optional accessibility pass, set `AXE_PATH` to an existing local axe.min.js. For an alternate extracted adapter set `ADAPTER_DIR` to that directory. No browser testing libraries are included in this release.

## Observations

- Four core tests passed. They cover the bilingual sample, independent schema, omitted values, false and zero, glossary restrictions, invalid boundaries, unsupported properties and three actions.
- Eight adapter tests passed using separate processes and actual UTF-8 stdio frames. These include the bundled terminal client, handshakes, unavailable and legacy capabilities, discovery, malformed and oversized frames, recovery, out-of-order replies, error replies, invalid content, decline, cancel, acceptance, transport cancellation, timeout, stale IDs and shutdown.
- Both browsers opened the local file offline under a Chinese browser locale. Checks covered English startup, selecting and remembering Chinese, preserving data across language changes, fallback with invalid or inaccessible storage, direct editing, recovery after invalid import, required fields, changed options, range errors, keyboard actions, replacement protection and parsed JSON downloads. No HTTP requests or uncaught page errors were observed.
- Layout checks used desktop viewport widths of 960, 1280 and 1440 CSS pixels at 100%, 125% and 200% CSS zoom. This exercises reflow without changing the user's browser settings. Automated axe-core 4.10.3 checks reported no violations on the initial screen, accepted state and Chinese editing screen. These checks do not establish full accessibility conformance.
