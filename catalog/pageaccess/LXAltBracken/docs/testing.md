# Testing LXAltBracken 0.1.0

Local validation on 2026-12-27 used Windows 11 Pro, Node.js 24.22.3, Playwright 1.62.1 and these desktop browsers. All test content is synthetic. The extension test uses the installed browser engines in headless mode with fresh profiles. Daily profiles are never used.

| Operating system | Browser | Standalone file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## Repeat from source

Node.js 20+ and built-in modules suffice for the build and core tests. For browser tests make Playwright available to Node and install the corresponding desktop browser. Supply absolute paths to the standalone file and extracted extension directory. Use either channel as the last argument.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXAltBracken.html>" msedge
node tests/browser.cjs "<absolute path to LXAltBracken.html>" chrome
node tests/extension.cjs "<absolute path to unpacked extension>" msedge
node tests/extension.cjs "<absolute path to unpacked extension>" chrome
```

The extension test requires a browser supporting the CDP Extensions.loadUnpacked and Extensions.triggerAction commands. It enables extension debugging for that test instance only. It creates a unique profile under PROFILE_ROOT or the temporary directory and leaves it there for inspection. CAPTURE_DIR optionally names an existing screenshot directory. AXE_PATH optionally points to a local axe-core script for offline page checks. No browser tools ship inside the product.

## Coverage

- Six Node tests cover distinct text states, literal and referenced text, gallery rules, typed lists and limits, MV3 permissions, icon sizes and the self-contained resource policy.
- Offline Playwright opens the file URL with a Chinese browser locale, checks English first use and explicit switching, reload, invalid preference, denied storage, sample and draft handling, keyboard navigation, malformed input and recovery, confirmed file replacement cancellation, local file import, empty results, long text, unknown names and folding. Inert markup includes script, iframe and image references. No external requests were observed. Layout probes use 960, 1280 and 1440 desktop widths, with additional effective CSS viewports corresponding to 125% and 200% zoom. Local axe-core checks ran with default rules on the main views and input dialog.
- The extension runs in a fresh profile on synthetic documents served by local interception. A real browser action grants temporary tab access. Checks cover a second tab, ordered descriptions, individual reveal, group policies, style preservation, forced display, unresolved role images, attribute and referenced text changes, insertions, pause, resume, alternate grouping, side switching, close and focus restoration. The test triggers the browser action on an internal page and verifies the recovery tooltip before retrying on the fixture. It uses actual browser tab zoom at 125% and 200%, verifies language reopening and invalid values, then simulates unavailable storage in the isolated test world and checks keyboard dismissal.
- A walkthrough and automated checks cannot establish full accessibility conformance. No assistive-technology user study, physical Mac validation, site-specific compatibility guarantee or store review was performed.
