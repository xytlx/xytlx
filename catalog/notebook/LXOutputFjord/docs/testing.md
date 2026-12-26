# Verification for 0.1.0

The following checks used synthetic data in clean browser contexts on Windows 11 (build 22631). Node.js 24.22.3 ran the build and tests. Playwright 1.62.1 drove installed desktop browser channels in headless mode with offline networking and request observation.

| Environment | Observed result |
| --- | --- |
| Node.js, built-in test runner | 7 tests passed |
| Windows, Chrome 158.0.8127.108 | Import, selections, preview, HTML download and reopen passed. Zero external requests and page errors |
| Windows, Edge 159.0.4402.78 | Same workflow passed. Zero external requests and page errors |
| macOS | No device test |

The core suite checks the serialized HTML for omitted fields, ordering, UTF-8 text, inert markup, unsupported MIME data, escaped output, malformed notebooks, count limits, image headers and boundary sizes. File and report checks include the exact limit and one byte above it.

Browser tests use a Chinese locale with English first run. They cover language persistence after reload, invalid and blocked storage, sample data, list filters, bulk and per-cell changes, inspection, keyboard controls, retained work, empty notebooks and recovery after invalid files. The suite checks 960, 1280 and 1440 CSS-pixel desktop widths. It simulates 125% and 200% scaling using CSS zoom and reduced layout viewports. It does not control the browser toolbar.

The download is opened as HTML. The checks compare selected Chinese text against the preview, verify both raster dimensions and look for hidden source, run count, suppressed output, metadata, JPEG comment bytes and active elements. A second export deliberately includes one source and excludes its neighbor. An additional Chrome print check found all 84 synthetic headings and the last marker on 14 pages from both the main screen and the print preview. Physical printing was not tested.

An axe-core 4.10.3 scan reported no violations in the tested English and Chinese sample views, print preview and synthetic import. Automated scans and keyboard checks do not establish full accessibility conformance. Screen reader testing was not performed.

## Reproduce

Run from the extracted source folder. The build and core tests need Node.js 20 or newer. Browser tests additionally require Playwright on the module resolution path and installed desktop browsers. Set `AXE_PATH` to an existing trusted local axe-core browser script to include the automated accessibility checks.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXOutputFjord.html>" chrome
node tests/browser.cjs "<absolute path to LXOutputFjord.html>" msedge
```

Use the actual HTML path in place of the placeholder. To visually check the workflow, open the built file, inspect the second cell, toggle its code and run number, switch languages and open Print preview. Confirm that the same figure, source and run number appear. Reset and export again. The selected code and run number should disappear from the saved file.
