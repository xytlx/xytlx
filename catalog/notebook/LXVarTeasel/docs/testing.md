# Local verification for 0.1.0

The following runs used synthetic inputs on Windows with Node.js 24.22.3 and CPython 3.12.14. No live notebooks, personal datasets or installed editor profiles were accessed.

| Surface | Environment | Evidence |
| --- | --- | --- |
| Comparison | Node test runner | Four tests passed for exact names, four statuses, shape-only changes, metadata validation, limits, filtering and sorting. |
| Collector and CLI | CPython and Node subprocesses | Three tests passed. A self-referential list, a 20,000,000-element array, a 4000 × 5000 view, a released view, an oversized range and trapped special methods were exercised. No trap fired. Tests checked actual files, refusal to overwrite, omitted values, language options and invalid input. |
| Browser | Windows, Microsoft Edge 159.0.4402.78 | Offline browser suite passed, including three axe scans. |
| Browser | Windows, Google Chrome 158.0.8127.108 | Offline browser suite passed, including three axe scans. |
| Other platforms | macOS | No native run. Safari and other browsers were not verified. |

Each browser used a fresh, offline, headless Playwright 1.62.1 context. The suite starts with a Chinese locale, verifies English first use, an explicit switch both ways, reload, invalid preferences and blocked storage. It opens individual files and a pair, rejects malformed replacements, checks filters and a 10,000-row page boundary, exercises keyboard selection and compares a downloaded report with the shared engine while a filter hides rows. No HTTP(S) requests were observed. Desktop viewport widths 960, 1280 and 1440 were exercised in both languages at 100%, 125% and 200% CSS zoom. These are layout tests, not OS display scaling or manual browser zoom tests. The table can scroll within its own region. axe-core 4.10.3 reported no violations in the tested sample, filtered result and Chinese view. This is partial coverage. No screen reader or independent user study was run.

## Reproduce

Run in the extracted source root. The core has no test dependencies. Adapter tests require `python` on Windows or `python3` elsewhere, or set `PYTHON` to a trusted interpreter executable. Use the optional `LX_ADAPTER` environment variable to test a separately extracted adapter directory.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXVarTeasel.html" msedge
node tests/browser.cjs "/absolute/path/to/LXVarTeasel.html" chrome
```

The browser tests require locally available Playwright and the selected browser. To repeat accessibility scans, set `AXE_PATH` to a trusted local axe-core browser script before running. The suite skips these scans if no script is configured. The runtime page includes none of the testing tools. The optional `LX_SHOTS` variable points to an existing test output directory where the browser checks write en.png, action.png and zh.png.

The checked-in example in `web/sample.json` is synthetic output from `python -m tests.sample`. Regenerating on a different Python build can change the byte counts. The deterministic HTML build always uses the checked-in example.
