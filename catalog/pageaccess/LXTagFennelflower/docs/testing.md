# Verification of 0.1.0

The desktop test environment was Windows 11 Pro (10.0.22631) with Node 24.22.3, Playwright 1.62.1, axe-core 4.10.3, Google Chrome 158.0.8127.108 and Microsoft Edge 159.0.4402.78. Each browser ran headless with an isolated context, offline networking and synthetic input. No personal feed, regular browser profile or macOS device was used.

## Replay

From the extracted source root, use Node 20+ for the build and core tests. For browser tests make Playwright available to Node, install the desktop browsers in your own test environment and optionally set AXE_JS to a local axe.min.js. Keep the browser tests in a disposable test area. They use temporary profiles and do not erase persistent test profiles. The optional SCREEN_DIR variable points to an existing directory for screenshots.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXTagFennelflower.html" chrome
node tests/browser.cjs "LXTagFennelflower.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

To check delivery files, substitute the absolute path of the released HTML and the root of the separately unpacked extension ZIP. The latter must contain manifest.json. Extension checks use Chromium's extension debugging protocol in a dedicated temporary profile. They load the unchanged manifest and invoke its actual toolbar popup. No test permissions are added to the extension.

## Results

- All eight core cases passed, including mixed scripts and normalization, Chinese punctuation, exclusions, bounds, tag-only statistics, all 15 nonempty subsets of a four-tag sample and their pair counts.
- Chrome and Edge passed the file workflow with a Chinese browser locale and English first launch. The tests exercise sample and personal data, keyboard activation, the installation dialog, a bad UTF-8 file, corrected input, tag search, pair ranking, intersection and union, preservation during language changes, detail view, cancel and confirmed clear, JSON download and invalid or blocked storage.
- Both channels passed unpacked toolbar use. Five tagged posts yielded six distinct tags and eleven pairs. River and Water matched two posts together and five in union. Checks include real scrolling and animation, unchanged markup and an unrelated tab, stale post recovery, selection priority, hidden and editable content, split inline tags, empty input, a restricted internal page and subsequent recovery.
- Offline layout checks cover desktop widths 960, 1280 and 1440 with equivalent viewport reductions for 125% and 200%, plus CSS zoom at 1440. These do not emulate every OS scale or physical monitor. The popup was inspected at 800 × 504 CSS pixels. Sampled automated axe scans on both channels reported no violations. Automated results do not establish full accessibility conformance.

The tool has no online service or installation script. Browser tests are development-only. The included preview uses the built-in sample.
