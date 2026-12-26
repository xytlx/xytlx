# Verification for 0.1.0

Local run on 2026-12-26. Windows 11 build 22631, Node.js 24.22.3, Playwright 1.62.1. Each browser run used a clean headless desktop context with a Chinese browser locale, networking disabled and synthetic files loaded from memory. The standalone page was opened from disk.

| Platform | Browser | Result |
| --- | --- | --- |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Passed offline workflow and screen checks |
| Windows 11 | Google Chrome 158.0.8127.108 | Passed offline workflow and screen checks |
| macOS | Desktop browsers | Not tested |

## Reproduce

From the source root with Node.js 24, run the following commands. Build and core tests need only Node built-ins.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXRouteBower.html" msedge
node tests/browser.cjs "/absolute/path/to/LXRouteBower.html" chrome
```

For browser checks, use an existing installation of Playwright resolvable by Node and the selected desktop browser. Set `AXE_PATH` to a trusted local axe-core script for the optional automated accessibility pass. The verification run used axe-core 4.10.3 on the initial English table, the comparison and the Chinese workspace. No rule exclusions were used.

## Coverage

- All 12 core cases passed. They include unknown properties, precise numbers, duplicate keys, incompatible versions, depth and entry limits, four stable keys in both directions, fixed indices, inherited locks, stale changes, snapshot independence, risk hints and exact rollback.
- Browser checks compared downloaded JSON to synthetic inputs. They exercised multi-file import, atomic failure and retry, hidden names and paths, empty folders, inert script and markup fixtures, a repeated ID, click, keyboard and drag reordering, aliases, previews, two imported collections, snapshot undo and reset. The tests observed no HTTP or HTTPS requests or page errors.
- English first launch, explicit choice, restored language, invalid preference, unavailable storage and language changes in dialogs were checked. Desktop viewport widths were 960, 1280 and 1440 CSS pixels. Tests used CSS zoom at 125% and 200% plus reduced desktop viewports for the effective layout widths. These checks do not change system display scaling.
- For a quick visual check, open the HTML and preview the sample Orders folder by name. The first and last requests stay in place and six move. Focus a row to trace the link. Cancel and verify the original sequence remains. Then apply and undo.

These checks do not establish full accessibility conformance, collection runner compatibility or exhaustive detection of order dependencies. No external service, real credential, physical macOS device or screen reader was used.
