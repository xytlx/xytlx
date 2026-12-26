# Verification for 0.1.0

Checks on 2026-12-26 used only generated fixtures, local file URLs and isolated browser profiles.

| Platform | Environment | Observed result |
| --- | --- | --- |
| Windows | Node.js 24.22.3 | Seven core checks and four process checks passed. |
| Windows | Microsoft Edge 159.0.4402.78 | Offline desktop workflow and axe checks passed. |
| Windows | Google Chrome 158.0.8127.108 | Offline desktop workflow and axe checks passed. |
| macOS | Desktop browsers and CLI | No native run. |

## Repeat from the extracted source root

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXRepoBoughlet.html" msedge
node tests/browser.cjs "/absolute/path/to/LXRepoBoughlet.html" chrome
```

Use Node.js 20+ for the build and CLI. The tests use built-in modules except for browser automation. For those two runs, make Playwright resolvable and the named browser available. Replace the example with the absolute page path. To repeat the accessibility scans, set `AXE_PATH` to an existing trusted local axe-core distribution before launching. No test dependencies are bundled. `ADAPTER_DIR` can point to the extracted adapter for process tests. Filesystem link tests require local hard link and directory junction or symbolic link support.

The core tests cover same-path aliases, traversal and unsafe names, rejected bytes, secret-shaped synthetic strings, dependency pruning, variable fences, byte offsets, UTF-8 including BOM, exact limits and whole-file skipping. The CLI is invoked as a real process with temporary project roots and an outside fixture. It rejects duplicate or missing selections, linked roots and linked ancestors. Hard links and junctions do not contribute content.

The browser test checks English on a Chinese locale, switching both ways, reloads, invalid preferences, unavailable storage, sample reset, keyboard selection, dialog dismissal, invalid and duplicate aliases, filtered roots, long names, empty states, search, removals, original file preservation, actual downloads and Markdown equality with a separate CLI process. It tests 960, 1280 and 1440 CSS pixel desktop viewports with 100%, 125% and 200% document CSS zoom. This tests layout scaling without changing system or browser settings. Axe ran with default rules on sample, preview, Chinese, empty and imported states. Browser automation supplies local directories through the file chooser. Native OS dialogs, screen readers, other browser versions, Node.js 20 itself and other operating systems have not been verified.
