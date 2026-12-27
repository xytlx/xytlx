# Test record for 0.1.0

The preview shows the running file in its temporary example workspace. Fixtures are original and use reserved example addresses. Browser tests run offline with fresh profiles and synthetic pages. They never load a daily profile or change the extension permissions.

## Reproduce

From the source root with Node.js 20 or later, run the following. The first two commands require only built-in modules. For browser tests, provide a locally available Playwright with desktop Chrome and Edge installed. Use recent builds with the Chrome DevTools Protocol Extensions domain. Replace `extension` with the absolute path to the folder extracted from the extension ZIP to test the actual package. The first argument to the file test can likewise be the absolute path to the distributed HTML.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXRemindAlder.html chrome
node tests/browser.cjs LXRemindAlder.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

The extension driver creates a test-only profile in the system temporary directory and leaves it there for inspection. It enables extension debugging only in that isolated test process. Browser tests can use a separately supplied local axe-core script via the AXE_PATH environment variable. Audit code runs only in the testing session. It is not bundled. ALDER_PROOF optionally names an existing destination for test screenshots and the accessibility snapshot.

## Recorded checks

Windows 11 23H2 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. The local checks ran on December 28, 2026.

| System | Browser | Evidence |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Local file in Chinese browser locale, English fallback, both languages, local state and real unpacked MV3 toolbar action |
| Windows 11 | Edge 159.0.4402.78 | Same file and extension scenarios in an independent profile |
| macOS | No browser run | Not verified on hardware |

- Six core tests cover acceptance boundaries, rollover, invalid dates, duplicate and stale writes, capacity, due ordering, state transitions, language fallback and calendar folding by UTF-8 byte length.
- The file suite exercises the installation guide, keyboard language change, reload, invalid preference, blocked storage, isolated examples and draft restoration, query warning, invalid and duplicate submissions, editing, completion, restoration, delete cancellation and confirmation, a long title and a downloaded calendar. It checks for page errors and HTTP requests. It measures each language at 960, 1280 and 1440 desktop viewport widths using 100%, 125% and 200% CSS zoom. This tests layout scaling, not the operating system's display settings.
- The extension suite uses actual browser action dispatch and the unmodified manifest. It checks the prefilled source and the visible selection including a second page, exclusion of a different window, unchanged original pages, a restricted browser page, one explicit visit, one-page saving, editing, completion, restoration, postponement, deletion, language synchronization, a malformed store and clearing data.
- A fixture advances a real stored deadline to a few seconds away. The driver closes the workspace and observes the actual alarm and badge via browser APIs. The test deliberately clears the alarm and badge before restarting the browser on the same test profile. If the temporary installation does not resume automatically, the same unmodified extension is loaded from the same directory. The driver checks the retained records, recalculated badge and next scheduled alarm before opening the dashboard. This covers recovery after startup or reload. It does not prove automatic persistence of temporary installations or physically suspend the machine.
- An accessibility snapshot and automated axe scans cover the empty, example, Chinese edit and batch selection views. They supplement keyboard and layout checks. No screen reader certification, native calendar alert delivery, system notification, store installation or physical sleep test is claimed.
