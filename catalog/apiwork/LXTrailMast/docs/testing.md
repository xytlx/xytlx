# Verification for 0.1.0

Tests used original synthetic JSON only. Tested locally on Windows 11 x64 (10.0.22631), Node.js 24.22.3, desktop Edge 159.0.4402.78 and Chrome 158.0.8127.108 in isolated Playwright sessions with network access disabled.

From an extracted source folder run these commands. The browser checks require Playwright resolvable by Node and the indicated installed browser. Set AXE_PATH to a local axe-core browser script to include the accessibility checks. Those test tools are not bundled.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXTrailMast.html msedge
node tests/browser.cjs LXTrailMast.html chrome
```

The HTML argument may also be the absolute path of the delivered page. Set TRAIL_ADAPTER to an absolute path of the extracted CLI folder to exercise that copy. The tests use temporary working directories.

- Six codec tests passed. They check exact unchanged UTF-8 bytes with BOM and CRLF, large numbers, order, repeated names and IDs, stability after an endpoint edit, altered layout, missing and extra parts, unsafe references, malformed input and credential rejection.
- Five process tests passed. They cover language memory and storage failure, fresh destinations, no overwrite, change confirmation, invalid arguments, empty sets, directory junctions and hard links.
- Both browser runs passed. They load the file directly, check the sample, search, change languages while editing, compare a change, undo, download and re-import a ZIP, reject corrupt input, open a directory, select individual files, confirm drift and compare downloaded bytes. They exercise keyboard opening and closing of help, inert markup, reload, invalid preferences and unavailable storage. Checks include 960, 1280 and 1440 CSS pixel widths, reduced desktop viewports corresponding to 125% and 200% zoom, and separate CSS zoom. They do not operate the browser's zoom menu.
- axe-core reported no violations in the tested initial, change and Chinese rebuild views. Automated checks and keyboard walkthroughs do not establish complete accessibility or usability.

No macOS device, external API, upstream import client, real account or real credential was used. Node 20 is the intended minimum, not a separately tested runtime. Credential recognition and filesystem link checks have the limits described in the guides.
