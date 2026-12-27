# Validation for 0.1.0

## Run locally

Use Node.js 20 or later with full ICU support in the extracted source folder. The build and core tests need only Node built-ins.

```sh
node build.cjs
node --test tests/core.cjs
```

For the following tests, provide a resolvable Playwright package and locally installed Chrome and Edge with CDP extension debugging support. Unzip the extension into its own folder. Replace each example path with an absolute path. Set AXE_PATH to an existing axe-core script to include the optional accessibility audit. LX_SHOTS can point at an empty directory to capture screenshots.

```sh
node tests/browser.cjs "/path/to/LXChordPansy.html" chrome
node tests/browser.cjs "/path/to/LXChordPansy.html" msedge
node tests/extension.cjs "/path/to/unpacked" chrome
node tests/extension.cjs "/path/to/unpacked" msedge
```

The extension test creates a fresh temporary profile for each run and leaves it for inspection. It enables extension debugging only there. It loads the supplied manifest unchanged and triggers the actual browser action. Use only trusted test packages, never a personal browser profile. Synthetic sites are fulfilled in memory with the network offline.

## Observations

Windows 11 Pro build 22631, Node.js 24.22.3, Playwright 1.62.1, Chrome 158.0.8127.108 and Microsoft Edge 159.0.4402.78. The following checks passed on the desktop test machine on 2026-12-28.

- Six core tests cover logical and empty lines, words, punctuation boundaries, Chinese, flags, combined accents, joined emoji, partial clusters, selections and large text round trips.
- Both browsers opened the standalone file offline. Checked the sample, a user draft, mode keys, text entry, canceling replacement, invalid input, reading UTF-8, actual downloaded bytes, a long rewrite and undo, scroll position and collapsing controls. No external page requests were observed.
- Checked English first use with a Chinese browser locale, both switch directions, reopening, invalid and blocked preference storage. The offline layout passed at desktop widths 960, 1280 and 1440 with CSS viewport equivalents for 100%, 125% and 200%. A separate isolated run used native tab zoom at 125% and 200% from a 1440-pixel viewport in both browsers. No horizontal document overflow in either language.
- axe-core 4.10.3 returned zero violations for the sampled English and Chinese offline states. The keyboard path and real controls were exercised. This does not establish full accessibility conformance.
- Both browsers loaded the actual Manifest V3 package. Checked popup activation, live language change with a cut retained, word and line edits, selecting and restoring text, a 45,000 UTF-16 unit replacement and undo, input composition via CDP, site cancellation, externally changed content, changes to field eligibility, protected and rich inputs, exit, other-tab isolation and a restricted-page message. No form was submitted.

Testing used isolated headless desktop browsers and original fixtures. macOS, physical IMEs, screen readers, managed browser installations and arbitrary live sites were not tested. Browser-internal controls, policy and word segmentation can differ between installations.
