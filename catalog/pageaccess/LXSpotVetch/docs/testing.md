# Verification notes for 0.1.0

Local checks on 2026-12-27 used Windows 11 23H2, Node.js 24.22.3 and Playwright 1.62.1. Browser tests used installed, headless desktop channels, isolated profiles and original synthetic content. The screenshots are browser viewport captures. The extension fixture is a simulated feed at a reserved test domain, with requests fulfilled locally. No social network, account or personal post was used.

| Environment | Offline reader | Unpacked MV3 |
| --- | --- | --- |
| Windows 11, Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11, Edge 159.0.4402.78 | Passed | Passed |
| macOS | Untested | Untested |

## What was checked

- Unit tests cover residual corrections, pause and stop, preference validation, literal text and length limits.
- Reader checks use a file URL, a Chinese browser locale, English first use, keyboard selection, sample inserts, picture growth, jumping, return, pasted markup, one-line input, invalid input, reset protection and retry. They exercise switching and reopening, invalid preferences, unavailable storage and no HTTP requests. Both languages were checked at 960, 1280 and 1440 desktop widths with 100%, 125% and 200% browser zoom. A no-permission helper sets zoom only in the test profile. axe-core 4.10.3 was run on the English reader, Chinese result and installation dialog. Automated checks do not establish complete accessibility conformance.
- Extension checks use CDP to install the unpacked folder and trigger the actual action on the intended tab. They cover article and paragraph selection, main page with native anchoring on and off, an independent pane, three prepended blocks, insertion below, earlier image growth, jump and return, arrivals during a visit, removal of a new item and loss of the anchor. Position tolerance is 2 CSS pixels. They check wheel movement, pause, resume, language switching and persistence, fallback, storage failure, keyboard selection, stop, cancellation, a second tab, a blocked page and recovery.
- Unverified cases include organization-managed restrictions, real social networks, virtualized feeds and complex multi-pane layouts. No supported site list is implied.

## Repeat from the extracted source root

Use a recent Node.js (20 or newer). The first two commands require no dependencies. The browser scripts require Playwright available to Node and installed Chrome and Edge versions supporting the CDP Extensions domain. Only use trusted test files. The scripts create fresh profiles in temporary storage, leave them in place and close the test browsers. Set AXE to an installed axe.min.js to include accessibility checks.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXSpotVetch.html chrome
node tests/browser.cjs LXSpotVetch.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

To verify a distribution instead, substitute the absolute path to its standalone HTML and the absolute path to the extracted extension folder containing manifest.json. For a manual check, open the reader, enlarge the image above the blue marker, insert two updates, view them and return. The marked story should remain at its original vertical coordinate. Scroll manually and verify that the state changes to paused without pulling the view back.
