# Reproducing the checks

Version 0.1.0 was exercised on Windows 11 (build 22631), Node.js 24.22.3 and PowerShell 7.6.9. The standalone page ran over file URLs in isolated headless desktop Microsoft Edge 159.0.4402.78 and Google Chrome 158.0.8127.108 with Playwright 1.62.1. No macOS hardware, Safari, Node 20 runtime, third-party assistant client, screen reader or human usability study was tested.

## No dependencies for the core or adapter

Run from the extracted source folder with Node.js 20 or newer.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The build inlines the source files, license and original graphics into LXProseOusel.html. Compare its bytes with the downloaded HTML. The two suites passed 12 tests, including real CLI and stdio processes, mixed Chinese and English, case, boundaries, exceptions, adjacent terms, overlapping terms, protected code and links, literal replacement, stale selections, size errors, broken JSON, handshake, discovery, split UTF-8 frames, error recovery and explicit revision. To exercise an extracted adapter bundle, set the environment variable `ADAPTER_TEST_PATH` to its absolute main.cjs path before running the adapter tests.

## Optional browser tests

Use a test environment where Node can resolve Playwright and the two desktop browsers are installed. Run each command from the source folder, replacing the placeholder with the absolute path to the separate HTML file.

```sh
node tests/browser.cjs "/absolute/path/to/LXProseOusel.html" msedge
node tests/browser.cjs "/absolute/path/to/LXProseOusel.html" chrome
```

Both runs passed. The harness checks first use in a Chinese browser locale, language persistence and fallback, unavailable storage, keyboard decisions and undo, a completed example, plain text preview and downloaded bytes, glossary editing, malformed data recovery, literal HTML, long text, UTF-8 files, cancellation, imports and a long file name. No HTTP(S) page requests were observed. The width checks use 960, 1280 and 1440 CSS pixels with 100%, 125% and 200% CSS zoom in both languages. This tests reflow, not OS magnification or browser chrome.

Set `AXE_FILE` to a local copy of axe.min.js for optional automated checks. With axe-core 4.10.3, the initial view, preview, glossary, help and editor reported zero violations in both browsers. Automated checks cannot establish full accessibility. For example screenshots, set `PROOF_SHOTS` to an existing empty output directory. These variables are only used by the tests.
