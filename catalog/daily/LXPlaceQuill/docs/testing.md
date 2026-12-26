# Testing LXPlaceQuill

Run commands from the extracted source directory. The build and core checks need only Node.js. The browser tests use an existing Playwright installation, an installed desktop browser channel and an absolute path to the HTML under test. If Playwright is outside the usual module search path, set NODE_PATH to the directory containing that package.

```sh
node build.cjs
node --test tests/core.cjs
```

In PowerShell, pass the actual built file or replace the first line with the path to the release copy.

```powershell
$html = (Resolve-Path ./LXPlaceQuill.html).Path
node tests/browser.cjs "$html" msedge
node tests/browser.cjs "$html" chrome
```

For accessibility checks, make axe-core resolvable or set AXE_PATH to the absolute path of a trusted local axe.min.js. A missing engine prints a skip message, which is not a passing audit. To retain screenshots, set CAPTURE_DIR to an existing empty directory for each run. Screenshots use synthetic records only. The test uses isolated, offline browser contexts, temporary files and local downloads. It does not require a server or an existing browser profile.

## Coverage

- Core tests exercise strict decimal coordinates and ordering, height conversion, Unicode name comparison, intersecting filters, spreadsheet text escaping, XML declaration checks, UTF-8 decoding and plot bounds.
- File tests check mixed GPX and KML, namespaces, nested folders and MultiGeometry, repeated filenames, invalid coordinates, malformed XML, DTD rejection, inert markup, unsupported files, depth and file size. Routes, tracks and lines must never appear as saved places.
- An invalid batch must keep the active sample. A mixed batch must yield four points, including two with the same name. CSV checks read the downloaded bytes, including headers in both languages, current units and records beyond the rendered list. Folder imports leave the inputs unchanged.
- UI checks cover language on a fresh profile with a Chinese browser locale, switching during a paused file read, keyboard navigation, clearing and restoring, reopening, invalid preferences, blocked storage, chart selection, drag and drop, source filters and report dialogs.
- Layout checks cover 960, 1280 and 1440 CSS pixels and a 720 × 500 viewport. A separate 720 × 500 context with device scale factor 2 exercises the effective desktop space at 200% on a 1440 × 1000 display. This is a viewport simulation.
- The harness fails on unexpected browser errors, external network requests or axe violations in the checked states. It permits the browser's internal downloads interface. The scan covers the English sample, help, Simplified Chinese sample, import report, both languages after import and the magnified comparison.

## Reference environment

| Operating system | Browser channel | Coverage |
| --- | --- | --- |
| Windows 11, build 22631 | Microsoft Edge 159.0.4402.78 | Headless desktop, offline file URL |
| Windows 11, build 22631 | Google Chrome 158.0.8127.108 | Headless desktop, offline file URL |
| macOS | Desktop browsers | Not tested |

The reference tools were Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Automated checks cannot establish full accessibility or usability. Screen readers, physical Mac hardware and a study with end users were outside this test run.
