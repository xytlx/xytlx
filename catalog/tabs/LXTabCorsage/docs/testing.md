# Desktop verification for 0.1.0

Tests conducted on Windows 11 (build 22631) with Node.js 24.22.3 and Playwright 1.62.1. Temporary browser contexts used synthetic data only. Both browsers were run headless with offline contexts. The extension was loaded unpacked into a fresh profile via the browser debugging protocol. No user profiles or external services are required.

| System | Browser | Observed |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Practice, keyboard, native tab zoom, toolbar action and group API tests passed |
| Windows 11 | Edge 159.0.4402.78 | Practice, keyboard, native tab zoom, toolbar action and group API tests passed |
| macOS | Chrome / Edge | Not tested |

## Repeat the checks

In the extracted source root, run these commands with Node 20 or newer. Replace the quoted paths with the standalone file and the extracted folder containing manifest.json. The browser scripts require a resolvable Playwright package and local browser installations supporting the CDP Extensions domain. For the optional accessibility check set AXE_PATH to a trusted local axe.min.js. No downloads occur in the tests.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXTabCorsage.html" chrome
node tests/browser.cjs "/path/to/LXTabCorsage.html" msedge
node tests/extension.cjs "/path/to/unpacked-extension" chrome
node tests/extension.cjs "/path/to/unpacked-extension" msedge
```

- Core tests cover the manifest, plan parsing and round trips, duplicate group names, tab movement, batch validation and stale state comparisons.
- The file test opens a real local file without an extension, checks English startup in a Chinese locale, input and radio retention, switching, reload, invalid and blocked preferences, keyboard operation, safe text rendering, JSON download and import, invalid data and recovery. It exercises 960, 1280 and 1440 CSS pixel desktop viewports at 100%, 125% and 200% layout zoom. A separate isolated profile loads a local copy through an intercepted test URL and drives native tab zoom to 125% and 200% via the browser API. The test checks for overflow and opens the editor in each language.
- The English practice screen and Chinese group dialog returned no axe-core 4.10.3 violations in these runs. The test also checks the accessible name of a group action. This is a limited automated check. No screen-reader or formal conformance evaluation was performed.
- The extension test checks the registered Alt + Shift + G binding and triggers its toolbar action programmatically. It exercises keyboard events inside the actual popup, group metadata, additions, movement across multiple source groups, re-creation of an emptied group, one-step undo after reopening, pinned selection, stale tab, stale rename, stale undo, invalid and blocked language storage, and the first group in an empty window. It compares native membership and metadata, checks another window and the unchanged test page, and rejects a stale action on the browser's internal extensions page without injecting code. Only the fixture removes a synthetic tab to simulate an external close.
- Toolbar popups can disappear on focus changes. If the debugging target is lost the test reports it and retries the complete run once in a clean profile. Assertion failures are not retried. Physical operating-system key dispatch, enterprise policies, account sync, collaborative groups and physical cross-platform devices were not tested.

To check manually, select two disposable unpinned tabs, open the toolbar action, create a group, then reopen the action and choose Undo. Check that both tabs are still open and back in their former groups. To check conflict handling, change the destination in the browser before undoing. An obsolete undo must be disabled or rejected.
