# LXBranchPane 0.1.0 test record

Tested 2026-12-26 on Windows 11 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. Tests ran headlessly with fresh browser contexts and synthetic fixtures only.

| Desktop environment | Standalone viewer | Unpacked Manifest V3 extension |
| --- | --- | --- |
| Windows 11, Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11, Edge 159.0.4402.78 | Passed | Passed |
| macOS | Untested | Untested |

## Replay

Run from the extracted source root. For browser checks provide locally available Playwright and the named browsers with CDP extension loading support. Replace the sample paths with the actual file and the extracted folder containing the manifest.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXBranchPane.html" chrome
node tests/browser.cjs "/path/to/LXBranchPane.html" msedge
node tests/extension.cjs "/path/to/unpacked-extension" chrome
node tests/extension.cjs "/path/to/unpacked-extension" msedge
```

- **Core**. Twelve Node tests cover empty or missing opener metadata, observed removal, reassignment, duplicate identities, broken edges, cycles, a 5,000-level chain, window filtering, manual changes, folds, title privacy, snapshot round trips, invalid files and permission checks.
- **Viewer**. The tests exercise English startup in a Chinese locale, live switching, stored and invalid preferences, unavailable storage, selection, title filtering, keyboard navigation, editing, cancel and recovery, empty input, a long literal HTML-like title and downloads with or without titles. Widths of 960, 1280 and 1440 desktop pixels were checked at 100%, 125% and 200% equivalents via CDP viewport and device scale overrides. These emulate layout and scaling, not operating-system magnification. A rendered accessibility snapshot was inspected by test assertions. With `AXE_PATH` pointing to a trusted local copy of axe-core 4.10.3, automated scans of the English and edited Chinese sample returned no violations. This does not establish full accessibility compliance.
- **Extension**. Tests load the specified directory into disposable profiles, use offline routes for synthetic pages, specify opener IDs when creating fixture tabs through Chromium and trigger the actual toolbar action via CDP. They check a separate window, unknown and restricted rows, an ancestor chain, branch collapse, child navigation, real tab activation, reuse of the pane, unchanged order and opener IDs after view edits, title and tab lifecycle events, language across reload, redacted JSON download and reopening those exact bytes in the independent viewer. The app never writes opener IDs. The browser can omit them or change them when a parent closes.
- **Limits**. No production profile, private data, third-party site, store installation, physical macOS machine, user study or screen reader session was used. A browser policy may prevent developer-mode loading. The standalone viewer can still be used without installing the extension.
