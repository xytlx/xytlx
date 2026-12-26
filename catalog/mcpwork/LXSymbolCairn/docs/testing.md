# Test evidence for 0.1.0

Local checks on 2026-12-26 used synthetic data only. Windows 11 build 22631, Node.js 24.22.3, Python 3.12.14 for packaging, Playwright 1.62.1 for browser tests. Node 20 is the intended floor. It was not independently exercised.

| Environment | Evidence |
| --- | --- |
| Node.js | Four core tests and four child-process stdio tests passed. Both LSP shapes, duplicate names, hierarchy, selection containment, exclusive ends, zero-based positions, freshness, sanitized labels, initialization, discovery, paging, all four tools, error recovery and localized help. |
| Windows, VS Code 1.143.1 | The VSIX installed under an isolated profile and extension directory. A separate test host loaded its extracted extension. The built-in TypeScript provider returned 14 symbols in two selected files. The MCP adapter found all three reset definitions at the exported positions. |
| Windows, Edge 159.0.4402.78 | Offline file page, English and Chinese, sample and editor import, layout matrix and axe-core checks passed. |
| Windows, Chrome 158.0.8127.108 | Same offline and layout checks passed. |
| macOS browsers | No Mac hardware run. |

The editor tests use real document symbol providers, including a synthetic provider returning an unsafe source-like label. Unsupported documents, external files, unsafe labels, cancellation and attempted overwrite were rejected. The test calls the real review and save path with test callbacks in place of clicking native dialogs. It checks a synthetic body marker and path exclusions. It does not establish coverage of other providers.

Desktop widths 960, 1280 and 1440 were checked at 100%, with 125% and 200% equivalents via the Chromium desktop CSS viewport and device scale factor. No OS zoom settings were changed. The browser tests use real controls for language changes, reloading with missing, invalid and unavailable storage, keyboard navigation, file filtering, scrolling, hierarchy, copy, invalid import recovery, stale data and sample download. A test clipboard captures the payload and simulates denial without changing the system clipboard. Axe-core 4.10.3 ran with default rules on the English, Chinese and imported views. This is partial automated coverage, without a screen reader run.

## Reproduce from extracted source

Use trusted local builds and fresh output paths. The core and stdio suites need only Node. The browser test needs Playwright accessible to Node and the corresponding installed browser. If available, point LX_AXE to a local axe.min.js, LX_FIXTURE to the synthetic JSON produced by the editor test and LX_SHOTS to a dedicated empty screenshot folder. Leave LX_SHOTS unset to avoid writing images.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
python build-vsix.py
python -m zipfile -e LXSymbolCairn.vsix unpacked
node tests/editor.cjs "unpacked/extension" "<VS Code executable>" "synthetic.json" "adapter/main.cjs"
node tests/browser.cjs "<absolute path to LXSymbolCairn.html>" msedge
node tests/browser.cjs "<absolute path to LXSymbolCairn.html>" chrome
```

To test release artifacts, extract the supplied VSIX in place of building it, point the last editor argument and LX_ADAPTER at the extracted adapter main.cjs, and use the distributed HTML. The editor launcher creates a disposable user profile, extension directory and workspace. It never installs into the normal profile. Only open trusted local code in an extension test host.
