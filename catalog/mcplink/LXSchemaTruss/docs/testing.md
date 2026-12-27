# Testing LXSchemaTruss 0.1.0

## Observed on Windows

Tested on Windows NT 10.0.22631, Node.js 24.22.3 and Playwright 1.62.1. Browser tests used temporary offline contexts with a Chinese locale on Microsoft Edge 159.0.4402.78 and Google Chrome 158.0.8127.108. No external HTTP requests were observed. No macOS machine, other browser engine, Node 20 runtime or third-party assistant was tested.

- Five engine cases covered source identity, duplicate occurrences, missing and additional tools, structural changes, array order, escaped paths, absent schemas, compact UTF-8 byte counts, Unicode truncation, inclusive limits, order changes, empty inputs, immutability, malformed data, incomplete pagination and limits.
- Three process cases ran the CLI and two real stdio sessions. They checked language selection, version negotiation, initialization, discovery, ping, split multibyte frames, overflow, errors, recovery, shutdown and agreement between JSON text and structured results.
- Browser checks used the actual file URL. They exercised the sample, source reordering, changed values, filters, both languages, keyboard selection, reload, unavailable and invalid preferences, local file import, draft protection, malformed and incomplete lists, oversized data, long inert markup in names, empty lists, and downloaded JSON. The waterfall rows were checked for alignment.
- Desktop layout checks used widths 960, 1280 and 1440 with effective 100%, 125% and 200% zoom via Chromium viewport and pixel-ratio emulation. These are layout checks, not physical display tests. Optional axe-core 4.10.3 checks found no violations on the English sample, Chinese changed-schema view or English editor error state in either browser. This does not establish full accessibility conformance. No screen reader or operating-system file picker was tested manually.

## Repeat

From the extracted source folder, use Node 20+ for the build and built-in tests. The browser script additionally needs Playwright resolvable by Node and the selected desktop browser installed.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXSchemaTruss.html msedge
node tests/browser.cjs LXSchemaTruss.html chrome
```

You can replace the HTML argument with an absolute path to the standalone download. To test an extracted adapter, set `TRUSS_MAIN` to its absolute main.cjs path. Set `TRUSS_AXE` to a trusted local axe.min.js file to run the optional accessibility checks. Set `TRUSS_SHOTS` to an existing empty output directory to save three screenshots. Tests only use synthetic data.

For an independent check, use the example in the README. Each compact tool object occupies 47 UTF-8 bytes. With the same two inventories, change the budget from 47 to 94. Both tools now fit while scan remains missing from the observed assistant snapshot.
