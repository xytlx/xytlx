# Test record for 0.1.0

Tests used synthetic text only, a local HTML file and clean headless browser contexts on Windows 11 (build 22631). No browser profile from regular use was loaded. No external service, userscript manager or installed scripts were involved.

| Environment | Observed result |
| --- | --- |
| Node.js 24.22.3 | 10 core tests passed |
| Windows, Chrome 158.0.8127.108 | Offline browser suite passed |
| Windows, Edge 159.0.4402.78 | Offline browser suite passed |
| macOS browsers | Not tested |

## Run from a source checkout or unpacked source

Node.js 22+ is sufficient for building and testing the comparison core. The optional browser suite requires Playwright (tested with 1.62.1) available through Node module resolution, plus the corresponding installed browser channel. Set `AXE_PATH` to a trusted local axe-core JavaScript file for accessibility checks. The recorded runs used axe-core 4.10.3. Without that variable the suite skips axe. No test libraries ship with the application.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXGrantGleam.html" msedge
node tests/browser.cjs "/absolute/path/to/LXGrantGleam.html" chrome
```

Use the actual absolute HTML path in both browser commands. Leaving out both arguments targets the source-root HTML and Edge.

## Coverage and limits

- Core tests exercise UTF-8 decoding and limits, missing, nested and lookalike boundaries, multiline string lookalikes, duplicate and reordered declarations, retained entities, changes next to inserted declarations, original line positions, folding, large-change fallback and localized records. A deterministic randomized check compares 180 pairs of short repeated-line sequences with an independent length calculation.
- Browser tests start offline under a Chinese locale. They exercise the example, key filtering, line jumps, fold controls, a keyboard-triggered file chooser, one- and two-file synthetic drag events, swap, notes, cancellation, readback of English and Chinese text downloads, identical files, error recovery and blocked or invalid language storage. The page is reopened in the same isolated context for the preference check.
- The desktop matrix uses viewport widths 960, 1280 and 1440 CSS pixels with CSS zoom at 100%, 125% and 200% in both languages. It checks document width, usable comparison space and change navigation. These are page zoom simulations. The tests do not change system scaling or browser preferences. The preview is a 1440 × 900 capture of the real example.
- Automated axe scans cover the example, selected declaration, Chinese body view, empty state and malformed input. No rule exclusions are applied. This does not establish full accessibility compliance. No manual assistive technology, macOS or operating-system file association tests were performed.
