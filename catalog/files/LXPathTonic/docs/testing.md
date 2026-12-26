# Testing LXPathTonic 0.1.0

## Build and core regression

Use Node.js 24 in the source directory. There are no build dependencies outside Node.

```sh
node build.cjs
node --test tests/core.cjs
```

The core tests cover nested paths, mixed separators, reserved devices including superscript digits, case, NFC, invalid components, trailing spaces and dots, file/folder conflicts, duplicate entries, extension handling, hidden direction controls, length warnings, secondary collisions, unknown targets and CSV guards. A 3,000-entry duplicate batch is checked again after suggestion allocation.

## Browser regression

Make Playwright and axe-core available to Node through a local test environment or NODE_PATH. Browser checks require installed desktop Edge and Chrome. The tests use isolated contexts, a temporary fixture directory and browser downloads. They do not use an existing browser profile. To run in PowerShell, pass the absolute path to the built or distributed HTML file.

```powershell
$html = (Resolve-Path -LiteralPath ./LXPathTonic.html).Path
node tests/browser.cjs "$html" msedge
node tests/browser.cjs "$html" chrome
```

The runner opens the file offline under a Chinese browser locale. It checks English on first use, the example, keyboard input, search, filters, row details, preference persistence, fallback for invalid or inaccessible storage, both report formats and switching languages without losing a draft. It also checks UTF-8 multi-file intake, bad input recovery, directory selection, path display, pagination and 10,000-entry input using both a synthetic paste event and a text file. The large paste event uses in-memory data without reading or replacing the system clipboard.

| System | Browser | Offline scenarios | Accessibility |
| --- | --- | --- | --- |
| Windows 11 Pro, build 22631 | Edge 159.0.4402.78 | Passed | Five axe scans, no violations reported |
| Windows 11 Pro, build 22631 | Chrome 158.0.8127.108 | Passed | Five axe scans, no violations reported |
| macOS | Desktop browsers | Untested | Untested |

The local test environment used Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Each browser exercised 960, 1280 and 1440 CSS pixels and a 720 × 500 viewport equivalent to 200% zoom on a 1440 × 1000 content area. This checks available layout space. Native browser zoom, OS dialogs, screen readers and real transfers to other file systems are outside this automated coverage.

## Quick manual check

1. Open the HTML from a folder containing no other app files. Confirm the example appears.
2. Select the first row. Check that an existing name blocks the initial suggestion.
3. Paste a clean and a reserved name. Toggle the language, choose an unknown destination and export JSON. Both entries should require verification.
4. Try a malformed UTF-8 list. Check that the previous batch remains visible. Import a valid list and confirm that the error clears.
5. Open a new tab with the same local file. Check the selected language and confirm that only the example appears.
