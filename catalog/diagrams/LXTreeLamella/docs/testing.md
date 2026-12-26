# Testing 0.1.0

Test date 2026-12-26. All input was synthetic. The browser suites used a local file, a new headless browser context per run, offline mode, a Chinese browser locale, and a failure on any observed HTTP or HTTPS request or uncaught page error.

| OS | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 build 22631 | Microsoft Edge 159.0.4402.78 | Passed |
| Windows 11 build 22631 | Google Chrome 158.0.8127.108 | Passed |
| macOS | Safari, Chrome, Edge | No device tested |

Node.js 24.22.3 ran 24 passing tests with the built-in runner. They covered indented forests, reordered and quoted columns, same labels with different IDs, JSON and table round trips, parent resolution, cycle paths, malformed input, capacity limits, folds and branch paths. A 160-node forest with variable sizes was checked pairwise for overlap and boundary containment in each of four orientations.

Playwright 1.62.1 exercised the sample, importing pasted and file data, failed imports and correction, duplicate IDs, missing parents and cycles, undo/redo, sibling order, path controls, direction, spacing, level filtering, selecting a folded search result, keyboard navigation, branch export, JSON re-import, long English and Chinese labels, plus locating a node in a 1,000-root forest. The suite parsed the downloaded SVG as XML and checked visible scope, escaped text and node counts. It compared actual JSON downloads including an imported copy of the sample.

English first use, explicit switching, switching during a failed draft, reload, invalid preference and unavailable storage were exercised. Desktop viewports included 960, 1280 and 1440 CSS pixels. Additional CSS zoom checks at 125% and 200% covered overflow, language switching, and opening and dismissing import. These are layout checks, not operating system scaling tests.

The test runs used axe-core 4.10.3 with its default rule set on the workspace and selected dialog states. No violations were reported at the tested checkpoints. This does not establish full accessibility conformance. Screen readers, other browser engines and native file chooser dialogs were not tested.

## Repeat locally

Use Node.js 20+ from the extracted source directory. The build and core suite have no package dependencies. Make Playwright available to Node for browser tests and provide installed Edge or Chrome. For accessibility checks set `AXE_PATH` to a trusted local axe.min.js before running. Without that variable the browser suite reports the accessibility scan as unconfigured.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXTreeLamella.html" msedge
node tests/browser.cjs "/absolute/path/LXTreeLamella.html" chrome
```

Compare the rebuilt HTML byte for byte with the distributed HTML. The browser commands accept the distributed file independently of the working tree.
