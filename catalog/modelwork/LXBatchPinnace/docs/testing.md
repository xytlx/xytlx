# Verification record · 0.1.0

Windows 11 Pro 23H2, Node.js 24.22.3, Playwright 1.62.1, desktop Edge 159.0.4402.78 and Chrome 158.0.8127.108. All inputs were synthetic. No account, API or paid request was used.

## Reproduce from extracted source

Use Node.js 20 or newer. Building and running core and CLI checks need no installed packages.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXBatchPinnace.html" msedge
node tests/browser.cjs "/absolute/path/to/LXBatchPinnace.html" chrome
```

For the last two commands replace the quoted path with the actual file. Use an existing local Playwright installation resolvable by Node and installed browser channels. To include accessibility checks, point AXE_PATH to a trusted local copy of axe-core. The browser test can save synthetic downloads and three screenshots when PINNACE_SHOTS is set to a dedicated empty folder. For a separately extracted CLI, set PINNACE_ADAPTER to the trusted adapter folder before the CLI test. These variables are optional and test-only.

## Evidence

- Nine core tests passed. They cover UTF-8, BOM, CRLF, multilingual multiline CSV, quoting, JSONL keys, invalid sources and IDs, both text endpoints, exact byte boundaries, oversize rejection, missing, duplicate and unknown results, errors, CSV formula mitigation and selected retries. A 50,001-row case produced parts of 50,000 and one. The generated ID survived the subset retry.
- One CLI process suite passed. It exercises preview, build, map recovery, multi-file matching, invalid arguments and bad lines, selective retry, existing output refusal, language memory and unavailable preference storage.
- Both desktop browsers passed the offline exercise using isolated contexts with a Chinese locale. The checks cover English first launch, both switches with edits and selections, reload, invalid preference, blocked storage, keyboard control, row details, empty search, file input, syntax errors, correction, downloaded ZIPs, result filters, external maps and retries. HTTP and HTTPS requests were blocked and tracked. No external requests or page errors were observed.
- Inspected the English builder, the matched sample and Chinese JSONL preview at 1440 × 900. Axe reported zero violations on those three states in both browsers. A keyboard focus issue in the scrollable JSONL view and overflow at narrow effective desktop width were fixed and retested. This is a scoped automated check, not an accessibility certification.
- Desktop layout checks use 960, 1280 and 1440 CSS pixel widths plus 125% and 200% CSS zoom and zoom-equivalent viewports. They do not simulate every OS scaling setting. No mobile, macOS, Safari, screen reader, live API, full 200 MB load or Node 20 runtime was tested.
- The synthetic sample has 7 successes, 2 failures, 2 missing source IDs, 1 duplicate source ID and 1 extra unknown ID. The report contains 12 source rows. Selecting SEA-003 exported only that request. Synthetic browser ZIPs opened with valid entry checksums.

## Maintenance

Rebuild and rerun after changing either interface or the shared parser. Keep the HTML, adapter and source versions together. Local tests are sufficient for this standalone, dependency-free release. No hosted workflow is included.
