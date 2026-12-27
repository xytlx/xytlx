# Testing LXReadThyme 0.1.0

## Verified environment

Windows 11 build 22631, Node.js 24.22.3, Playwright 1.62.1. The browser suites used headless desktop channels in separate temporary profiles, with Chinese browser locale at first start. No macOS hardware, real personal pages, managed browser installations, external sites, account sync or physical assistive technologies were tested.

| Browser | Offline file | Unpacked MV3 action |
| --- | --- | --- |
| Chrome 158.0.8127.108 | Passed, including restart | Passed |
| Microsoft Edge 159.0.4402.78 | Passed, including restart | Passed |

The eight core tests cover mixed counts, fractional progress, exact minute rounding, shortest-first fit, URLs, strict import schema, updates, permissions and offline resource embedding. The HTML test uses keyboard and pointer input, 960, 1280 and 1440 CSS pixel widths, and CSS zoom at 100%, 125% and 200%. It exercises English first use, language changes with an open form, invalid preferences, restart, blocked storage, sample isolation, a selected text file, filtering, correction of rejected input, deletion confirmation and JSON transfer. The tested screens returned zero violations with axe-core 4.10.3. This is limited automated evidence.

The extension suite loads the unchanged unpacked manifest via the Chromium debugging interface. It triggers the actual toolbar action and sends pointer events into the popup. The browser stays offline. Intercepted synthetic pages provide known counts with extra hidden text, editable fields and a second article. One fixture with 640 Han characters and 1,760 words at 40% completion gives six remaining minutes at the default rates. The suite checks the saved state, page isolation, a restricted blank page, a page without a readable article and reopening links. It exports four articles to the standalone UI, changes progress there, and imports the update back into the extension. The reopened popup must report 75%.

## Reproduce

Use Node.js 20 or newer in the extracted source directory. The build and unit tests use built-in modules. To repeat the browser checks, provide Playwright for Node and current installed Chrome and Edge with support for the Extensions debugging domain. Set the optional AXE_PATH environment variable to a local axe.min.js file to include accessibility checks. No test library goes into the product. Run the following with paths to the standalone file and the unpacked folder containing manifest.json.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXReadThyme.html" chrome
node tests/browser.cjs "/absolute/path/LXReadThyme.html" msedge
node tests/extension.cjs "/absolute/path/extension" chrome
node tests/extension.cjs "/absolute/path/extension" msedge
```

The tests use temporary profiles in the configured temporary directory. They do not target or delete an existing browser profile. Screenshots are optional. Set TEST_SHOTS_DIR to an existing directory to capture en.png, zh.png and action.png there. Tests use local synthetic inputs only.
