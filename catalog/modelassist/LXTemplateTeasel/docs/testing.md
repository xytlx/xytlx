# Test record · 0.1.0

Desktop verification on Windows 11 Pro 10.0.22631 with Node.js 24.22.3 and Playwright 1.62.1. The reported versions are the tested environment. Node 22 and macOS were not tested directly.

| Surface | Observed result |
| --- | --- |
| Core | 10 passing tests covering locations, escaping, raw blocks, dictionaries, nested calls, spaced names, local macros, selector literals, dynamic names, errors, limits and profile reuse |
| MCP stdio | 2 passing integration tests launching real processes, comparing structured results in English and Chinese and recovering after invalid JSON, unknown tools, invalid lists and a message larger than 1 MiB |
| Windows · Chrome 159.0.8154.113 | Passed the offline page workflow below |
| Windows · Edge 159.0.4402.78 | Passed the same workflow |
| macOS browsers | No hardware verification |

The browser run starts offline with a Chinese browser locale and verifies English first use, language persistence, invalid and unavailable storage, status filtering, source selection, file import, invalid JSON recovery, a simulated 5,000-line paste, navigation to line 5,002, a 128-character name, both downloaded JSON objects and no observed HTTP requests. It exercises 1440 × 900 and 1024 × 720 desktop layouts and a 150% CSS zoom overlap check. Optional axe-core checks on the example in light and dark modes found no violations in the selected WCAG A/AA rules. Automated checks do not certify accessibility. Large automated text insertion may be slow in Chromium. Prefer a UTF-8 file for long templates.

## Repeat from the extracted source folder

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXTemplateTeasel.html" chrome
node tests/browser.cjs "/absolute/path/to/LXTemplateTeasel.html" msedge
```

Use a writable copy for the build. Replace the page path with the full path on your computer. The first three commands need only Node. The last two need Playwright available to Node and the named browsers installed. Use a trusted local axe-core script via `AXE_JS` to include the optional accessibility pass. To exercise a separately extracted adapter with the integration tests, set `LXTT_ADAPTER` to its folder. No package installation is performed by the scripts.

## Manual checks

1. Open the page with networking disabled. The fictional example shows 9 rows, including a local definition and call. The two coverage bars show 4/7 and 6/7.
2. Choose **Differences** and select line 05. Check that `sequence` is selected. Switch languages and back. Press Alt+/, type `runtime A` and press Enter. Reopen the finder and press Esc.
3. Replace A with `{}` and run again. External references under A are unknown. Try invalid JSON and verify that exports are disabled until correction.
4. Load the example, export requirements, import the downloaded JSON as A and run. All seven external occurrences in A now match. Check that the report contains positions and names without the original template text.
5. Follow the [adapter guide](../adapter/README.md) to run its example with a compatible client. Automated stdio checks use a test client, not a third-party agent application.
