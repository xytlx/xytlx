# Local verification for 0.1.0

## Environment

Tests on Windows 11 with Node.js 24.22.3. Desktop browser engines were launched headlessly in temporary isolated Playwright contexts on local file URLs with network access disabled.

| System | Browser | Result |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Passed |
| Windows 11 | Chrome 158.0.8127.108 | Passed |
| macOS | Desktop browsers | Not tested |

Node 20 is the intended minimum. No separate Node 20 run or third-party assistant application is claimed. The adapter was tested directly over stdio. The web tool is independent of the adapter.

## Reproduce from the source root

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXDiagnosticCovelet.html>" msedge
node tests/browser.cjs "<absolute path to LXDiagnosticCovelet.html>" chrome
```

The build and Node tests use built-ins. For browser tests make Playwright available to Node and provide the named desktop browsers. Optional environment variables are LX_AXE (local axe.min.js), LX_SHOTS (existing output directory) and LX_ADAPTER (unpacked adapter directory for process tests).

- 11 core tests cover ANSI, mixed line endings, paths with colons and parentheses, Chinese, nested messages and codes, line markers, related records, duplicates, search, unknown data and limits. Wrong source and other branches stay out of the selected path.
- 5 adapter tests cover a live process with split UTF-8, handshake, ping, tool listing and invocation, invalid arguments, frame boundaries, size limits, recovery, CLI and localization. They use synthetic input.
- A separate local cross-check used TypeScript 6.0.3 on in-memory sample code. Plain, colored and structured diagnostics agreed on the location and two overload branches of TS2769. The colored and structured versions included the related location for a property mismatch. The compiler is not shipped or needed at runtime.
- Browser runs exercised the built-in example, manual input, selected UTF-8 files, folding, grouping, search, preview, download contents, clipboard action or fallback, malformed input, replacement protection, English startup in a Chinese locale, live switching, reopening, invalid and unavailable storage, keyboard use and long text. The UTF-16 source case used CRLF and a supplementary character before the highlight.
- Layout checks used desktop widths 960, 1280 and 1440 with effective viewport sizes for 100%, 125% and 200%, plus CSS zoom checks at 125% and 200%. These are automated approximations of desktop zoom. Local axe checks on the English example, export, invalid input and Chinese view found no violations in either browser. This does not establish complete accessibility conformance.

Screenshots use only the included example. No user project, client configuration, external account or personal browser profile is required.
