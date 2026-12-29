# Desktop verification — 0.1.0

Tested on 2026-12-29 using Windows 11 (10.0.22631), Node.js 24.22.3 and Playwright 1.62.1. Tests used installed desktop browser channels in isolated headless sessions with browser contexts offline. No site login was involved.

| OS | Browser | Standalone file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## What the tests check

- Six Node tests cover time-code precision, text round trips, line-number errors, count and size limits, overlapping and adjacent ranges, replay, restoration, failed seeks and comparison with an integer reference timeline.
- The standalone file starts in English under a Chinese browser locale. The test plays the 60-second sample and checks a 2–8 second merged skip, restores it and checks playback inside the range. It rejects a bad range and an unreadable video, opens an independent 16-second clock file from disk, checks a new skip, reimports an exported TXT file and compares the original video bytes. It marks 12 and 13 seconds, changes a mode, removes a range, checks keyboard action search and validates language retention, bad preferences and disabled storage.
- The extension suite loads the actual manifest through browser test automation. It waits for the installed action listener, triggers the browser's toolbar action on a locally fulfilled page and observes a real HTML video playing a Blob made from the clock file. The first 1–4 second skip stops recurring. The 6–9 second rule repeats after a single restored pass. Tests cover control-window reopening, preference persistence and fallback, disabled storage, turning skipping off, disconnecting, media removal and rescan.
- Initial English screen checks with axe-core 4.10.3 (WCAG 2 A/AA and 2.1 A/AA tags) returned no violations on the two tested channels. The browser suite checks an accessibility snapshot, keyboard focus, desktop widths down to 720 CSS pixels and HTTP(S) requests from the standalone page. This is a limited audit. Assistive technology and real third-party sites were not tested.

## Repeat the checks

From an extracted source folder, run with Node.js 22+.

```sh
node build.cjs
node --test tests/core.cjs
```

Browser checks require Playwright resolvable by Node and installed Chrome and Edge versions with the extension testing protocol. Set the optional environment variable AXE_JS to a trusted local axe-core script to repeat the axe check. The extension debugging flag applies only to a temporary profile. Use a writable temporary directory.

```sh
node tests/browser.cjs "<absolute path to LXSkipMyosotis.html>" chrome
node tests/browser.cjs "<absolute path to LXSkipMyosotis.html>" msedge
node tests/extension.cjs "<absolute path to extracted extension>" chrome
node tests/extension.cjs "<absolute path to extracted extension>" msedge
```

For a manual check, open the HTML, play the sample, watch the first jump from 4 to 9 seconds, then press Restore last skip. The player should go back to 4 seconds and continue through 9 seconds. Use Edit / import to try the README example. Confirm a first watch of 52 seconds and a replay of 54 seconds. Try the extension on a page video you can seek. Close the control window during playback, reopen it from the same tab and switch skipping off. Rewind to confirm a previously recurring section now plays normally.
