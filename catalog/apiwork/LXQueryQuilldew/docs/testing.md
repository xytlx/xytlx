# Testing LXQueryQuilldew 0.1.0

Local verification on 2026-12-29 used Windows 11 Pro 10.0.22631, Node.js 24.22.3 and Playwright 1.62.1. Installed Chrome 159.0.8154.113 and Microsoft Edge 159.0.4402.78 passed separate headless desktop runs. macOS, Safari, Firefox, the Node.js 22 minimum and third-party MCP clients were not tested. These checks are not a formal accessibility audit.

## Reproduce

Run inside the extracted source folder. Node.js 22+ is sufficient for build, core and adapter tests.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

Six core tests exercise local pointers, path-level inheritance, overrides, named values, explicit omission, changed samples, serialization, collisions, zero and false, invalid references and limits. Two stdio tests launch the server and check initialization, schema discovery, actual English and Chinese calls, errors, an oversized frame and recovery. Set LXQQ_ADAPTER to an absolute extracted adapter directory to test that copy.

Browser verification additionally requires Playwright resolvable by Node and both installed browser channels. In PowerShell use the following commands.

```powershell
$html = (Resolve-Path ./LXQueryQuilldew.html).Path
node tests/browser.cjs $html chrome
node tests/browser.cjs $html msedge
```

The browser checks start in a fresh profile with a Chinese browser locale. They cover English startup, language switching, reload, invalid preference, blocked storage, desktop widths of 1440 and 960 CSS pixels, 125% CSS zoom, light and dark modes, keyboard navigation, accessible names, invalid input, local file import, missing values, custom edits, copy acknowledgement or fallback, export, sample replay, a refused external reference and an operation without parameters. No HTTP(S) page requests or uncaught script errors were observed.

## Manual check

Open the HTML file offline. Select Fill examples, edit the region to `A + B` and check for `region=A%20%2B%20B`. Open Sources and verify the custom label. Export a sample, clear the operation, then import the sample to verify recovery. Try the smaller example in the README to check that an optional default stays out of the query until selected. No API server is needed.
