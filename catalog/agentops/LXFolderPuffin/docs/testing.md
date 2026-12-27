# Test notes for 0.1.0

The offline build was exercised on Windows 11 (10.0.22631) with Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. The browser tests used temporary profiles, a Chinese browser locale and synthetic inventories.

| Environment | Check | Result |
| --- | --- | --- |
| Windows, Chrome 158.0.8127.108 | Local HTML, downloads and visitor search | Passed |
| Windows, Edge 159.0.4402.78 | Local HTML, downloads and visitor search | Passed |
| Windows, Node.js 24 | 13 engine tests and 6 CLI or stdio tests | Passed |
| macOS, desktop browsers | No physical Mac available | Untested |

## Reproduce

From the unzipped source directory, use Node.js 20+ with the built-in test runner.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXFolderPuffin.html" chrome
node tests/browser.cjs "/absolute/path/to/LXFolderPuffin.html" msedge
```

The last two commands require a separately available Playwright module and installed browser channels. Set AXE_PATH to an existing axe.min.js to include automatic accessibility checks. The test prints whether those checks ran. No browser or test package is needed for daily use. Use a temporary directory with writable space. To compare bytes, rebuild from a fresh source archive and compare its HTML hash to SHA256SUMS.txt.

## Coverage

- JSON, CSV, plain links, invalid identity, inconsistent visibility, retraction during merge, rule priority, assignment retention, out-of-order or cyclic folder references, six levels, unsafe text and the 1,000-row boundary.
- Actual Node child processes for the CLI and MCP handshake, discovery, version negotiation, ping, both languages, errors, split and oversized lines, recovery and tool results. No live assistant account was used.
- File launch, English defaults, user language choice, reopening, invalid and blocked storage, keyboard reorder, undo, loading a sample, file import, malformed data, duplicate folders, cycle rejection, rules, move, merge, replacement cancellation, exports, project restoration, search and match counts. Zero HTTP requests observed in the main offline workflow.
- Desktop widths of 960, 1280 and 1440 pixels at 100%, 125% and 200% equivalents using CSS viewport size and device scale. This simulates zoom geometry. It does not operate the browser's zoom menu. Axe ran on the initial view, Chinese Markdown view, an import error and the exported page. No rule violations were reported on those views. Screen readers, full accessibility conformance, external hosting and live repository visibility were not tested.
