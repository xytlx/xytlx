# Verification of 0.1.0

The local Windows 11 Pro 10.0.22631 run used Node.js 24.22.3, Playwright 1.62.1 and desktop browser channels in headless mode. Tests used synthetic documents, a Chinese browser locale and isolated profiles. Neither macOS hardware nor a signed store build was tested.

| Environment | Single file | Unpacked MV3 |
| --- | --- | --- |
| Windows, Chrome 158.0.8127.108 | Passed | Passed |
| Windows, Edge 159.0.4402.78 | Passed | Passed |

## Reproduce

Run in an extracted source directory. Build and unit tests need only Node.js 20 or later. Browser tests additionally need a separately available Playwright module and installed Chrome and Edge with CDP extension debugging support. Point NODE_PATH at an existing module directory if necessary. Use absolute paths for the downloaded HTML and extracted extension folder.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXSlidePeony.html" chrome
node tests/browser.cjs "/path/to/LXSlidePeony.html" msedge
node tests/extension.cjs "/path/to/unpacked-extension" chrome
node tests/extension.cjs "/path/to/unpacked-extension" msedge
```

Set AXE_JS to an existing local axe-core browser script to repeat the automated accessibility scans. Set SHOTS to an existing output directory for screenshots. The tests create isolated directories under the system temporary folder. Each extension test reuses its own profile once to verify restart behavior. Profiles remain there for inspection. No everyday browser profile or external site is needed.

## Coverage

- Eight core tests cover abbreviated counts, calendar validation, clock and unit durations, URL schemes and credentials, CSV quoting, JSON round trips, invalid and oversized input, duplicates and stable unknown-last ordering.
- File tests open the standalone build offline. Checks include sample labeling, keyboard activation, manual English and Simplified Chinese switching, reload, invalid or blocked language storage, editing during a language switch, malformed input recovery, inert markup, filter and sort, list positions, undo, canceled replacement, a real download and reimport, and a 220-row list.
- Layout tests exercise desktop widths of 960, 1280 and 1440 CSS pixels at 100%, 125% and 200% CSS zoom and additional reduced effective viewport widths. These simulate desktop scaling. They do not change OS scaling. Local axe-core scans ran on both main languages and the import-error and editor states. Automated checks alone do not establish accessibility conformance.
- Extension tests load the original manifest with CDP, wait for the registered listener and trigger the browser toolbar action. Synthetic HTTP(S) traffic is intercepted in the offline context. Checks cover structured and plain listings, hidden nodes, duplicates, unsafe links, unrelated tabs, Chinese fields, source order, sorting, selection, download, locating a card, opening one URL, document replacement, no matches, a restricted browser page, worker termination and a fresh browser process. The browser reloads the unpacked folder for each process. No host permissions are added for testing.
- These tests verify supported examples. They do not guarantee detection across third-party sites or prove the correctness of rounded source values.