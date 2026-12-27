# Verification for 0.1.0

## Repeat

Run these commands from the extracted source root. Node.js 20+ is recommended. The core suite and build use only built-in modules. The browser suites need a test installation of Playwright visible to Node and recent desktop browsers supporting CDP Extensions.loadUnpacked and Extensions.triggerAction. Set TEMP, TMP and TMPDIR to an isolated writable test location. Extension profiles and downloaded test files can remain there. These commands neither open your personal browser profile nor install the tool into it.

```sh
node --test tests/core.cjs
node build.cjs
node tests/browser.cjs "path/to/LXDiscussVervain.html" chrome
node tests/browser.cjs "path/to/LXDiscussVervain.html" msedge
node tests/extension.cjs "path/to/extracted-extension" chrome
node tests/extension.cjs "path/to/extracted-extension" msedge
```

Replace the paths with the actual HTML and the extracted directory containing manifest.json. To test local source directly, use `LXDiscussVervain.html` and `extension`. Optional environment settings are `AXE_PATH` for a trusted local axe-core script, `LX_SHOTS` for an existing output directory for the two file screenshots, and `LX_ACTION` for the popup screenshot filename. These test tools are excluded from runtime code.

## Observed on Windows 11 Pro, build 22631

Node.js 24.22.3, Playwright 1.62.1, axe-core 4.10.3. Headless desktop runs with synthetic data and offline contexts.

| Browser | Standalone HTML | Unpacked MV3 |
| --- | --- | --- |
| Chrome 158.0.8127.108 | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed |

- Six Node tests exercised ID matching across reordering, whitespace, ambiguous and absent entries, malformed data and bounds, version-specific read state, previous-copy restoration, minimal snapshot fields and language fallback.
- The file test opened file URLs, tried the example, changed languages under a Chinese browser locale, used the keyboard to focus an unseen change, checked recovery from malformed JSON, loaded a local file, preserved literal markup, downloaded and parsed JSON, exercised overwrite/cancel, no visible replies, invalid settings and unavailable storage. Both languages were checked at widths 960, 1280 and 1440 with CSS zoom 100%, 125% and 200%. CSS zoom is a layout stress test.
- The extension test loaded the manifest as shipped, triggered its toolbar action and operated its real popup. An intercepted HTTPS fixture supplied an initial visit, edits, new replies, duplicates and missing entries. Assertions covered public confirmation, no implicit baseline, excluded private and folded replies, scroll position, the second unseen target, revision marks across popup reopen, overwrite and undo, stale targets, nested comments, public timestamp links, separate addresses, a private route, restricted browser page, cancel and clear, storage read errors and an unchanged unrelated tab.
- Optional axe-core checks returned no violations in the tested file views (English, Chinese, installation, inputs) and popup views (initial and two comparison states). These samples do not establish conformance across all assistive technologies.

No live account, real discussion or vendor website was used as a fixture. No macOS hardware, mobile surface, screen reader, storefront, cross-device migration or notification service was tested. Site markup and access policies can change. The preview shows the built-in sample.
