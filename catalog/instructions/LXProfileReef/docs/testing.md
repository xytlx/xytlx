# Verification for 0.1.0

Tests run on 2026-12-26 with synthetic fixtures. The runtime is the local HTML file. Only the browser test harness needs Playwright.

| OS | Browser or tool | Observed result |
| --- | --- | --- |
| Windows | Node.js 24.22.3 | 12 engine tests passed |
| Windows | Edge 159.0.4402.78 | Offline browser suite passed |
| Windows | Chrome 158.0.8127.108 | Offline browser suite passed |
| macOS | Desktop browsers | No physical macOS run |

The browser runs used Playwright 1.62.1 with fresh headless contexts and a Chinese browser locale. Tests covered English first launch, two-way language switching, preserved selections, reopening, invalid and denied storage, sample comparison, undo, keyboard selection, help and Escape, exclusion pagination, manual file inputs, failed second source, invalid UTF-8, oversized file, recovery, a download and reimport. Assertions checked the expected file bytes, absence of a synthetic marker from rendered content and storage, and no page HTTP requests.

The layout checks covered 960, 1280 and 1440 CSS pixels, CSS zoom at 125% and 200%, and equivalent 1152 and 720 pixel desktop viewports. No physical display scaling or OS zoom settings were changed. A separate on-disk synthetic fixture exercised all eleven fields and long model IDs and stayed unchanged after download in both browsers. The English preview is an Edge capture with built-in sample data.

Axe-core 4.10.3 reported zero violations under its default rules in the sample, comparison, exclusions, empty and syntax error views of both tested browsers. This is a limited automated check. No screen reader or human participant study was performed.

An additional development cross-check compared 45,957 synthetic examples with Python 3.12.14 tomllib. Both accepted 9,403 and rejected the rest in that corpus. All 933 nonempty generated snippets reparsed to the expected selected values. The corpus included table nesting, repeated definitions and mutations to strings, keys, separators and comments. It does not establish full TOML support. The separate development corpus is outside the distributed test suite.

## Reproduce the included tests

Use the extracted source directory and Node.js 20 or newer. No build dependencies are needed.

```sh
node --test tests/core.cjs
node build.cjs
```

To test the delivered page, make the Playwright module resolvable to Node and use a locally installed Edge or Chrome. Supply an absolute path to the HTML as the first argument. For example, when testing the regenerated page from PowerShell, run

```powershell
$page = (Resolve-Path ./LXProfileReef.html).Path
node tests/browser.cjs "$page" msedge
node tests/browser.cjs "$page" chrome
```

For automated accessibility checks set `AXE_PATH` to a trusted local copy of axe.min.js before running the browser command. When it is unset and no `AXE_JS` fallback is provided, the harness skips those checks. The page itself has no third-party runtime dependencies.

For a quick walkthrough, open the page, use **Compare samples**, choose a different model from B, resolve the remaining highlighted rows, and compare the downloaded file with the preview. Check **Excluded** for line numbers without input values. With a deliberately incomplete synthetic table header in B, the download must remain disabled until B is removed or replaced.
