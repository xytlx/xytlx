# Testing 0.1.0

## Reproduce

Use a current Node.js (tested with 24.22.3), Python 3.10+ (tested with 3.12.14) and an installed desktop Chromium browser with CDP Extensions.loadUnpacked and Extensions.triggerAction. The extension itself does not use CDP. No npm or pip dependencies.

From the source root, replace BROWSER with the quoted absolute path to the browser executable. Give each test a fresh writable output directory. Run Chrome and Edge separately.

```text
node --test tests/core.test.mjs
python -B build.py out
python -B -m zipfile -e out/LXScrollPlover-Extension.zip unpacked
node tests/guide.mjs BROWSER guide-check out/LXScrollPlover.html unpacked
node tests/browser.mjs BROWSER capture-check unpacked
```

The test runner launches an isolated headless desktop profile with a private debugging pipe. Never use a personal profile with these test flags. The synthetic fixture is served only on an ephemeral loopback port. External hostname resolution is blocked in the test browser. Once each local fixture is loaded, the source target is put offline and navigator.onLine is checked. The guide test runs on a local file in offline mode. The OS network setting is unchanged. Remove the disposable test output directories after reviewing their evidence.

For a smaller run add `editor` or `safety` as the last browser.mjs argument. The former covers normal captures and export. The latter covers interruptions and zoom. The PNG icons are already included. To render them from the original SVG, use `node tests/icons.mjs BROWSER icon-check` in a scratch checkout. Rasterization can vary by browser.

## Checks and observed results

Windows 11 build 22631, installed desktop executables in headless mode. No macOS validation, store review, user study or screen reader audit.

| Test | Chrome 159.0.8154.113 | Edge 159.0.4402.78 |
| --- | --- | --- |
| Full page, five captures | 1409 × 3637 | 1401 × 3637 |
| Scrolling panel | 737 × 1713, Enter | 737 × 1713, mouse |
| Crop after undo | 590 × 1199 | 590 × 1199 |
| Two PNG parts, heights | 8192 + 1039 | 8192 + 1039 |
| Browser zoom 125% | 1409 × 2700 | 1401 × 2700 |
| Growth, Escape, tab switch | stopped, restored | stopped, restored |
| Guide ZIP, local language, keyboard | passed | passed |

The tests load the unmodified unpacked extension and invoke its real action. A different RGB triplet identifies each physical row at the left edge of the synthetic fixture. The test decodes each downloaded PNG and compares that column from the first row through the last, including all joins and both part boundaries. The fixture draws a fresh physical-resolution reference after zoom. These checks cover row continuity, not every pixel or every site's layout. Full-page checks also count a 74-row sticky header and two fixed markers (24 and 19 rows). All reference rows matched. Consecutive API starts must be at least 500 ms apart.

Verify the fit-width view has no horizontal overflow. Use the overview and arrows to inspect alignment. A drag must update pixel bounds, undo must restore them, and switching languages must preserve edits. Enter a negative width on a split image and change the selected part. Save must stay disabled until recovery. Check that switching tabs leaves no output canvas. Inspect result.json and guide.json in the separate output directories.

Test-only page scripts simulate an invalid and inaccessible preference store. English starts by default. A valid Chinese preference survives reopening. Both directions remain usable when storage is blocked. Also check a restricted page, expired preview and visible keyboard focus in dark mode.

## Scope

The test suite uses local synthetic data only. For manual review, keep the browser in front and try a static page and one independently scrolling panel. Avoid pages with private content. A failed capture should give a reason or close after cancellation. Review the output before sharing. The local build and tests need no hosted workflow or repository credentials.
