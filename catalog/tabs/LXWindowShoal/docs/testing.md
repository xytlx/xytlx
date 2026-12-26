# Test record for 0.1.0

Local checks on 2026-12-26 used synthetic data and temporary, headless desktop browser profiles. The interface preview shows the offline exercise. No everyday browser profiles, real websites or private tab data were used.

| OS | Browser | Evidence |
| --- | --- | --- |
| Windows | Chrome 158.0.8127.108 | Practice and installed Manifest V3 action passed |
| Windows | Edge 159.0.4402.78 | Practice and installed Manifest V3 action passed |
| macOS | Chrome / Edge | Not tested |

## Reproduce

Use Node.js 20 or later. The build and seven core tests need only built-in modules. Browser tests additionally need Playwright resolvable by Node and a local Chrome or Edge with the CDP Extensions domain including loadUnpacked and triggerAction. The test environment used Node.js 24.22.3, Playwright 1.62.1 and an existing local axe-core 4.10.3 file supplied via AXE_PATH. If AXE_PATH is absent, the console reports skipped axe checks. No test libraries are bundled.

Run from the extracted source directory. Replace the paths below with absolute paths. The extension folder is the extracted ZIP root containing manifest.json.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXWindowShoal.html>" chrome
node tests/browser.cjs "<absolute path to LXWindowShoal.html>" msedge
node tests/extension.cjs "<absolute extension folder>" chrome
node tests/extension.cjs "<absolute extension folder>" msedge
```

## Coverage

- Core tests exercise case and Unicode normalization, hostname-only matching, eligibility and private flags, duplicate titles, combining status and window filters, stable ordering, wraparound, stale targets and invalid language preferences.
- Practice tests run offline with a Chinese browser locale. They exercise English first use, both language directions, focus and selection preservation, reopen, invalid and denied storage, Enter, Esc, shortcut resume, click, filters, empty results, reset, help, and the current marker after switching. Desktop viewports cover widths 960, 1280 and 1440. Additional root CSS zoom passes at 125% and 200% check horizontal overflow and interactive controls. This simulates scaling without changing browser settings. Automated accessibility checks include the accessibility tree and unmodified axe rules on first use, filtered results, empty results and help.
- Extension tests install the unpacked artifact in a fresh isolated profile. Only local, fulfilled example URLs provide page data. They verify the registered action shortcut, trigger the browser action through CDP, dispatch keyboard input to the real toolbar popup, read pin and mute flags, cancel without changing the active tab, reject a closed target, exclude a non-web current page, and verify the chosen active tab and last-focused window. Tab order, counts and the original window selection are checked before and after. The test harness alone creates and removes fixture tabs. Denied storage is also exercised in the extension document. Some headless windows can simultaneously report focused, so the test checks both a target transition and the browser's last-focused window.
- Only synthetic flags test playback and private-tab handling. No private windows or real audio are needed. Host OS key interception, physical displays, screen readers, actual page playback, managed policies and macOS hardware are outside these checks. Automated checks do not establish full accessibility conformance.

## Optional manual checks

In a test profile, open two normal windows with different example titles. Use the suggested shortcut, compare two rows with arrow keys and press Esc. The same page should remain active. Repeat with Enter and verify the destination window. Open the panel once more, change language, then close and reopen to check persistence. Remove the unpacked extension when finished.
