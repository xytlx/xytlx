# Local verification · 0.1.0

Windows 11 (build 22631), 2026-12-27. Node.js 24.22.3 and Playwright 1.62.1 were used for this run. Browser checks use the installed desktop channels in headless mode, fictional records and separate contexts.

| Browser | Standalone file | Manifest V3 |
| --- | --- | --- |
| Chrome 158.0.8127.108 on Windows | Passed | Passed |
| Edge 159.0.4402.78 on Windows | Passed | Passed |
| macOS desktop browsers | Untested | Untested |

## Repeat

Use a source checkout or the extracted source directory. Build and unit tests use Node.js built-ins. For UI tests make Playwright available to Node and have the chosen desktop browser installed. Replace the quoted arguments below with absolute paths. Use the directory containing manifest.json after extracting the extension ZIP.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXTableCatkin.html" chrome
node tests/browser.cjs "/path/to/LXTableCatkin.html" msedge
node tests/extension.cjs "/path/to/extracted-extension" chrome
node tests/extension.cjs "/path/to/extracted-extension" msedge
```

The browser scripts exercise clipboard writes with synthetic values. Use an isolated test environment. Extension tests create a fresh profile under the temporary directory or an existing directory specified by `LX_PROFILE_DIR`. They leave those profiles in place. The CDP debugging switch applies only to the launched test browser. The extension suite needs a recent browser exposing Extensions.loadUnpacked and Extensions.triggerAction. Set `LX_SHOTS` to an existing screenshot directory for optional PNG output. For the optional accessibility checks set `LX_AXE` to a trusted local axe.min.js.

## Coverage and boundaries

- Six core tests cover heading paths, nonadjacent columns, group-limited and zero row spans, blank cells, CSV and TSV quoting, multiline fields, neutralization, malformed quotes and size guards.
- The standalone test opens a file URL offline. It checks the sample, an imported Chinese order list, CSV bytes, quoted input, keyboard extension, changing header count, empty selection, canceling replacement, keeping a draft, real clipboard paste back into a text area, simulated clipboard denial, and an inert HTML file with remote references. It blocks and checks unexpected network requests.
- English startup under a Chinese browser locale, switching, reload, invalid settings and denied storage are checked. Layout checks cover 960, 1280 and 1440 desktop widths at 100%, 125% and 200% by adjusting available CSS viewport dimensions. A rendered accessibility snapshot and optional axe checks cover the initial English and Chinese workspaces. These checks do not certify accessibility.
- The extension test loads the unpacked directory through CDP, waits for the worker listener, then triggers the actual toolbar action on intercepted synthetic pages. It verifies a dragged range, a skipped column, two header levels, blank versus repeated spans, copy success, multiple and nested tables, hidden text, excluded controls, tab isolation, language persistence across snapshots, virtual and restricted pages, recovery and browser zoom via the tabs API. Browser settings are only visited as a negative case. Their contents are not recorded.
- The three test tables and the sample are synthetic. There was no test against signed-in sites, native spreadsheet applications or a physical Mac. Spreadsheet-specific paste and formula interpretation remain outside the browser test boundary.
