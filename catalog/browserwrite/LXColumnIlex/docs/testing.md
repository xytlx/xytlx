# Testing LXColumnIlex 0.1.0

Windows 11 build 22631, 2026-12-27. The installed desktop browser channels ran headless through Playwright 1.62.1. Input consisted solely of synthetic fixtures. The test profiles were isolated from everyday browsing.

| System | Browser | File opened offline | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome / Edge | Untested | Untested |

## Reproduce

Run these commands from the extracted source root using Node.js 20+ with full ICU. Node.js 24.22.3 was used. The core tests and build require only built-in modules. The browser suites additionally require Playwright on the Node resolution path and the chosen browser installed. Use absolute paths in place of the placeholders and repeat the last two commands with `msedge` in place of `chrome`.

```sh
node --test tests/core.cjs
node build.cjs
node tests/browser.cjs "<absolute path to LXColumnIlex.html>" chrome
node tests/extension.cjs "<absolute unpacked folder containing manifest.json>" chrome
```

The extension test needs the DevTools Protocol Extensions.loadUnpacked and Extensions.triggerAction methods. It enables extension debugging only for the fresh test process, blocks network traffic and fulfills requests to a synthetic test host locally. Each run creates a new temporary test profile and leaves it in place. The tests perform clipboard writes with synthetic data. Run them in an isolated test environment. Set `LX_AXE` to the path of an existing axe-core script for the optional automated accessibility checks. Set `LX_Q` to a dedicated, writable test directory for profiles and Chrome screenshots.

## Observations

- Seven core groups passed. They cover forward and reverse bounds, tabs, CRLF, blank and short rows, CJK, combining accents, flags, keycaps, joined emoji, size guards and an exhaustive small ASCII reference.
- The HTML opened from a file URL with a Chinese browser locale and displayed English. Explicit switches, reload, invalid preference and blocked storage, sample reset protection, empty input, corrupt and oversized files, recovery, raw text, keyboard selection, numeric bounds and mouse dragging were checked. A clipboard round trip and the downloaded UTF-8 bytes matched the expected text including padding. Denied clipboard access selected the preview for manual copying.
- Offline checks measured the first-screen buttons, long-grid scrolling and control overflow. The tested width and CSS zoom pairs were 960 at 100% and 200%, 1280 at 100% and 125%, and 1440 at 200%, with a 1440 × 900 baseline. axe-core 4.10.3 reported zero violations on the two tested offline workbench states in each browser. The keyboard and accessibility tree checks are limited in scope. No screen reader or human usability study was performed.
- The extension was loaded unpacked in each browser. Its toolbar action ran against both ordinary HTML and plain text. Tests exercised a visible block, an explicit DOM selection, a second untouched tab, form and hidden-content exclusion, repeated picking, drag, keys, clipboard success, downloaded bytes, invalid and remembered language, close, Escape and a restricted page followed by recovery. The plain-text fixture also exercised native browser zoom at 125% and 200%.
- The screenshot in the main README comes from the English offline run. Browser, site and font differences may affect the visual result. No public site, store installation or personal browser profile is required for these tests.
