# Desktop test record · 0.1.0

Checks performed on Windows on 2026-12-26. The browser tests used Playwright 1.62.1, clean headless contexts, a Chinese locale, offline access and synthetic documents. The test runner used Node 24.22.3. Nothing was installed into a daily browser profile.

| OS | Browser | Offline reader | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows | Chrome 158.0.8127.108 | Passed | Passed |
| Windows | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Desktop browsers | Untested | Untested |

## Reproduction

From the extracted source directory, run the following commands. Replace the two example paths with absolute paths to the standalone file and the **extracted** extension folder that contains manifest.json. The core tests and build use only Node built-ins. The browser tests need Playwright resolvable from Node and installed desktop browsers with CDP support for Extensions.loadUnpacked and Extensions.triggerAction. They enable extension debugging only in the temporary test instance. Set AXE_PATH to a local axe.min.js to include automated accessibility checks. No external code is fetched by the tests.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXScrollKestrel.html" chrome
node tests/browser.cjs "/path/to/LXScrollKestrel.html" msedge
node tests/extension.cjs "/path/to/unpacked-extension" chrome
node tests/extension.cjs "/path/to/unpacked-extension" msedge
```

* Six core cases exercise pixel, line and page conversion, bounded fractional targets, event eligibility, language fallback, strict preset validation and a stream of inputs arriving immediately before repaints.
* The offline tests use the file URL. They exercise keyboard range adjustment, both languages, reload, invalid and blocked storage, nested and long samples, typed and file text, oversize rejection, preset recovery, smoothing, reduced motion, installation help and Escape. They check for horizontal overflow at desktop widths 960, 1280 and 1440 with CSS zoom at 100%, 125% and 200%. CSS zoom is a layout stress test. The run included an accessibility tree check and axe-core 4.10.3 on the reader and help dialog.
* The extension is loaded into an isolated profile. The toolbar action opens the real extension popup on a locally fulfilled synthetic HTTPS page. A Playwright mouse wheel event at 80 pixels produced 160 pixels of vertical movement at 2× with smoothing off. The test clicks the on-page pause and resume controls, checks a second tab, exercises popup controls, validates restricted-page handling and confirms cleanup on history navigation and reload.
* Additional dispatched WheelEvents exercise fractional inputs, lines, pages, nested boxes, containment, boundaries, horizontal and modified gestures, forms and editable content. The tests check cancellation and position. They do not emulate all operating system gestures.

No physical trackpad, screen reader, every site layout, managed browser policy, store installation, macOS machine or human usability study was covered. The automated checks do not establish full accessibility conformance.

## Manual check

Open a non-sensitive article in a disposable test profile. Enable the extension, compare a slow and a fast preset, hide and restore the meter, pause and roll again. Check that Ctrl or Command zoom, horizontal gestures and text editing remain available. Follow a link and confirm the meter is gone. In the reader, compare a line event with a pixel event while adjusting line height. Only the line event should change.
