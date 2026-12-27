# Verification of 0.1.0

The following automated checks passed on Windows 11 (10.0.22631), Node 24.22.3 and Playwright 1.62.1 with fresh, headless desktop profiles. Both browsers used a Simplified Chinese locale with no previous language selection.

| Browser | Offline file | Unpacked MV3 action |
| --- | --- | --- |
| Chrome 158.0.8127.108 | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed |

- The nine core checks cover aspect ratio, fit for small and narrow images, pointer invariance, boundaries, resize, reset, invalid inputs, paired translations and manifest assets. Two package checks verify the standalone policy hashes and MIT notices.
- Both browser suites exercise widths of 960, 1280 and 1440 pixels, with Chromium zoom at 100%, 125% and 200%. The test controller uses the existing package in the isolated context to set zoom for these test tabs only.
- The disconnected file tests open both original samples and a local PNG, drop and paste test data, exercise malformed input and recovery, inspect keyboard, drag and wheel behavior, check English startup, switching, reload, bad settings and blocked storage. axe-core 4.10.3 reported zero violations on the English sample and Chinese chart in each browser. This is not a complete accessibility certification.
- The extension suite loads the original manifest with CDP and invokes the actual toolbar action. It tests multiple numbered targets, a CSS-stretched image, an 80 × 3600 image, pointer anchoring, drag, keyboard selection, natural and fitted dimensions, source removal, return to focus and scroll, empty and restricted pages, language handling and an unaffected second tab. An intercepted cross-origin image with caching disabled had exactly one request, for the initial page load.
- These runs use generated documents and intercepted image data. They do not exercise private sites, real network traffic, managed browser policies, physical screen readers, macOS or mobile devices.

## Replay

Extract the source archive and extension archive separately. Open a terminal in the source root. The dependency-free build and unit checks use Node 20 or later. No dependency installation is needed to run the viewer.

```sh
node build.cjs
node --test tests/core.cjs tests/package.cjs
```

The following checks need Playwright available to Node and the matching installed desktop browser channels with CDP extension debugging. Supply absolute paths in place of the quoted placeholders. Use a temporary directory dedicated to the run. Each run creates and retains a fresh browser profile there. Optionally set AXE_PATH to a trusted local axe.min.js for accessibility checks, and SCREEN_DIR to an existing empty directory for screenshots. Without AXE_PATH or AXE_JS the browser tests omit the optional axe check.

```sh
node tests/browser.cjs "<path to LXZoomFennel.html>" chrome
node tests/browser.cjs "<path to LXZoomFennel.html>" msedge
node tests/extension.cjs "<unpacked extension folder>" chrome
node tests/extension.cjs "<unpacked extension folder>" msedge
```

To check the return path by hand, focus a link before invoking the toolbar, select a visible image, magnify a detail and press Esc. Verify the original image is unchanged and the same link has focus if it still exists.
