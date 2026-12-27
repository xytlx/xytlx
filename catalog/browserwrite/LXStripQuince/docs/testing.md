# Testing LXStripQuince 0.1.0

## Observed desktop results

Tests used fresh, headless desktop browser profiles on Windows 11 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. All pages and inputs were synthetic. No user browsing profile was involved.

| Platform | Browser | Offline file | Unpacked Manifest V3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

- Nine core tests passed. Coverage includes all 64 subsets of a six-field query, repeat keys, byte-for-byte preservation of surviving encodings and fragments, invalid links, credential and signature indicators, batch limits and confirmation invalidation.
- The local HTML ran offline with a Chinese browser locale. Tests verified English default, both switch directions, language-only storage, a second tab, reload, invalid settings, storage denial, sample separation, empty input, invalid and protected entries, keyboard operation, copy and native paste, simulated clipboard denial with text selection, cancel and replacement gates, and the actual downloaded TXT contents.
- Layout checks used equivalent CSS viewport widths for 960, 1280 and 1440 desktop pixels at 100%, 125% and 200%. A separate isolated browser check changed actual page zoom to 125% and 200% on both browsers and restored 100%. The share preview was unchanged with no horizontal document overflow. Automated axe-core 4.10.3 checks on the English, Chinese and blocked offline screens found no violations. Screen readers and end-user studies were outside this run.
- The extension test loads the directory through the browser debugging protocol and invokes its toolbar action, using the original manifest. It exercises popup controls, checks copied text by pasting into a synthetic page, reopens the popup, checks unavailable storage and verifies signed-link refusal, a restricted blank page, recovery, unchanged page content and a second unaffected tab. There is no worker or automatic listener to restart. The test neither installs into a daily profile nor grants extra extension permissions.

## Reproduce

From the extracted source root with Node.js 20+ and the original files, run these commands. The build and core suite use built-in modules only.

```sh
node build.cjs
node --test tests/core.cjs
```

For desktop integration checks, make Playwright available to Node and have current desktop Chrome and Edge installed. Supply the actual absolute paths to the HTML file and the extracted extension folder containing manifest.json. An optional AXE_JS environment variable points to a local axe.min.js to enable the automated accessibility checks. Omit QUINCE_SHOTS unless saving synthetic screenshots to an existing test directory.

```sh
node tests/browser.cjs "<absolute path to LXStripQuince.html>" chrome
node tests/browser.cjs "<absolute path to LXStripQuince.html>" msedge
node tests/extension.cjs "<absolute path to unpacked extension>" chrome
node tests/extension.cjs "<absolute path to unpacked extension>" msedge
```

The extension test needs support for Extensions.loadUnpacked and Extensions.triggerAction in an isolated debugging session. Each run creates a unique temporary test profile and leaves it in the temporary directory for inspection. Test libraries, browser binaries and profiles are excluded from the product. Browser or enterprise settings can restrict clipboard or unpacked extension use.

To repeat the zoom check interactively, open the standalone file in an isolated desktop browser, note the preview, set page zoom from the browser menu to 125% and 200%, switch between the two languages and check that all controls remain reachable. Restore the initial zoom.
