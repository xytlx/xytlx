# LXFocusPrism 0.1.0 verification

Windows 11 (22631), 26 December 2026. Clean headless desktop contexts, synthetic local data only, no user profiles. The browser tests run offline and reject unexpected HTTP(S) requests. They do not exercise an external site or a subscription.

| Operating system | Desktop browser | Standalone HTML | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## Reproduce from the source directory

Node 24.22.3 was used. The build and five core checks use only built-ins. Browser tests require locally resolvable Playwright (tested with 1.62.1), installed browsers supporting the CDP Extensions domain, and a test-only debugging switch confined to a new temporary browser profile. Set AXE_PATH to a local axe-core script for the automated accessibility checks. The app has no such dependencies.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXFocusPrism.html>" chrome
node tests/browser.cjs "<absolute path to LXFocusPrism.html>" msedge
node tests/extension.cjs "<absolute path to unpacked extension folder>" chrome
node tests/extension.cjs "<absolute path to unpacked extension folder>" msedge
```

Use the actual delivery HTML and extract LXFocusPrism-Extension.zip into a new folder. The folder must directly contain manifest.json. To capture the three views, optionally set PRISM_SHOTS to an existing empty directory before the browser tests. Each channel uses the same three filenames.

## Observations

- Core checks cover permission and manifest boundaries, text structure and indentation, invalid and oversized data, literal markup and language fallback.
- File tests opened the local HTML directly, checked a first launch under a Chinese browser locale, both UI languages, a reopened tab, invalid and inaccessible local storage, input and typography retention, the guide, sample selection, return, outline navigation, paste and UTF-8 text load. Incorrect extensions, empty, corrupt and oversized files left the draft recoverable. Tests changed real browser tab zoom through the project extension's worker on an isolated profile. The initial standalone read and language checks run before the extension is loaded.
- Extension tests installed the unpacked directory with CDP and triggered the real toolbar action. Both browsers reported Alt + Shift + L for the reserved action. Tests covered article structure, nested lists, preformatted and inline code, cross-node partial selection, omitted controls and hidden text, a link-only page, dialog and large overlay, a restricted page, a removed source tab, refresh, language changes, shortcut action toggle, Escape, original scroll and DOM preservation, and a distinct second tab. No unexpected HTTP(S) requests were observed.
- Both surfaces were checked for horizontal overflow at 960, 1280 and 1440 desktop window widths with 100%, 125% and 200% tab zoom. The standalone test also checks CSS zoom. axe-core 4.10.3 returned zero violations in the sample views, setup guide, input error, pasted dark view and the extension's dark article. These checks do not establish complete WCAG conformance.
- The tests verify action dispatch and shortcut assignment separately. Physical OS hotkey delivery, browser policy exceptions, real-world site coverage, screen readers, human usability and other operating systems remain unverified.

For a manual check, load the extension, open a permitted test article, select a few words, press Alt + Shift + L, compare the result with the selection, and press the shortcut again. Check for key conflicts in the extensions manager if necessary. The toolbar is an alternate way to invoke that same action.
