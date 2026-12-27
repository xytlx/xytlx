# Testing 0.1.0

## Recorded run

The 2026-12-27 desktop checks used Windows 11 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. The real browser channels ran headless with fresh, separate profiles and a Chinese browser locale. The application began in English.

| System | Browser | Offline HTML | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

The local Node suite checks Markdown conversion, URL and credential handling, whitespace, filenames, embedded licensing and manifest scope. It requires no test packages.

The file test opens a file URL and exercises the built-in sample, keyboard language selection, both directions, a persisted preference, invalid preference, unavailable storage, installation guide, local file upload, synthetic rich paste, empty or invalid input and recovery. It checks trimmed sections, metadata, relative URLs, manual edits, canceling replacement, preview, copy feedback and downloaded bytes. Desktop viewport widths were 960, 1280 and 1440 CSS pixels with CSS zoom at 100%, 125% and 200%. The overflow assertions cover the page and visible buttons. CSS zoom is a layout test, not an OS scaling test.

The extension test installs an unpacked folder via the browser debugging protocol and waits for a listening worker. It invokes the registered toolbar action on a routed synthetic article and a partial selection, checks the other tab stays separate, verifies session removal and language changes, exercises restricted and missing-article pages and checks recovery. The editor download must match the draft byte for byte in UTF-8. The browser toolbar itself was not clicked by hand.

The harness fulfills only synthetic article navigations locally and intercepts unexpected HTTP(S) requests. No unexpected page requests or page exceptions were observed. The offline fixture includes script, image, stylesheet, video and frame references. These checks do not measure browser background services. Automated axe checks on the initial offline workspace, Chinese preview and extension result reported no violations. They do not establish full accessibility conformance. Screen readers, real third-party websites and browser stores were not tested.

## Repeat from the source folder

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXClipReedlet.html" msedge
node tests/browser.cjs "/absolute/path/LXClipReedlet.html" chrome
node tests/extension.cjs "/absolute/path/to/unpacked-extension" msedge
node tests/extension.cjs "/absolute/path/to/unpacked-extension" chrome
```

For the browser tests, provide a locally resolvable Playwright and the named desktop browser with support for CDP `Extensions.loadUnpacked` and `Extensions.triggerAction`. The extension tests enable debugging only inside the newly created test profile. Each run uses a separate temporary directory and leaves that profile in place. Never supply a personal profile. To include the optional accessibility assertions, set `LX_AXE` to a local copy of axe.min.js. For test screenshots set `LX_SCREENSHOTS` to an existing output directory.

For a manual check, use **Paste or open HTML** with `<article><h1>Harbor</h1><p>See <a href="/map">map</a>.</p></article>` and `https://harbor.test/log`. Expect a title and a link to `https://harbor.test/map`. Edit the draft, switch languages and save. Inspect the Markdown file as plain text.
