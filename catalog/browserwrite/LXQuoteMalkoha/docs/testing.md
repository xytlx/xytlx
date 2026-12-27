# Verification for 0.1.0

Local run on 2026-12-28. Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. Desktop browser channels were exercised headlessly with offline contexts. No personal profile, network account or live discussion was used.

| Browser | Offline file | Unpacked MV3 |
| --- | --- | --- |
| Chrome 158.0.8127.108 on Windows | Passed | Passed |
| Edge 159.0.4402.78 on Windows | Passed | Passed |

Run from the extracted source root. Use Node.js 22 or newer for the dependency-free build and nine core tests. Browser tests expect Playwright resolvable by Node and installed browser channels with CDP extension debugging support. If available, set AXE_PATH to a local axe-core script for the additional checks. Supply the HTML file and extracted extension directory as absolute paths when validating separate downloads.

~~~sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXQuoteMalkoha.html chrome
node tests/browser.cjs LXQuoteMalkoha.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
~~~

The HTML suite covers English first launch under a Chinese locale, both language directions, persistence, missing storage, invalid preference, retained edits, keyboard operation, sample selection, manual entry, unsafe links, shortening and restoring quotations, marking unanswered, reordering, deletion and undo, confirmation, invalid imports, file bytes and manual copy fallback. Desktop widths of 960, 1280 and 1440 CSS pixels were checked at 100%, 125% and 200% CSS zoom with additional reduced viewport checks for magnified windows. The two sample screens passed the available axe checks. These tests do not establish full accessibility conformance.

The extension suite creates a new temporary profile, installs the unchanged directory via Extensions.loadUnpacked and invokes Extensions.triggerAction on a selected synthetic HTML passage. It checks actual anchor IDs, the page-only fallback, rejected editing areas, excessive length, no selection, a browser-internal page, a separate tab, a different discussion, a query string, closing the editor, terminating the worker target, explicit clear and a browser restart. An actual JSON download passes through the offline editor and back into the extension. Test profiles stay in the temporary directory. The synthetic sites use reserved example names and are fulfilled locally.

Manual toolbar installation through the browser menus, macOS hardware, screen readers and arbitrary live websites were not tested. The simulated zoom checks do not change browser or OS preferences.
