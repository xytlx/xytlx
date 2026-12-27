# LXPinEgret 0.1.0 verification

## Environment

Local desktop run on Windows 11 Pro with Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Both browser channels used headless desktop mode, blocked networking and synthetic test data. No personal profiles were used.

| Desktop OS | Browser | Offline editor | Installed MV3 |
| --- | --- | --- | --- |
| Windows 11 Pro | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 Pro | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## Replay

From the extracted source root, run the following commands in order. Use absolute paths to the actual HTML and the unpacked extension folder if they are outside the root. The extension folder must directly contain manifest.json. The first two commands only use Node built-ins. The browser checks expect Playwright on the module path and each browser installed. Use a private temporary folder for the tests. The extension suite retains a dedicated profile and a sample download in that folder.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXPinEgret.html chrome
node tests/extension.cjs extension chrome
node tests/browser.cjs LXPinEgret.html msedge
node tests/extension.cjs extension msedge
```

Optional environment variables for replay

- Set `AXE_JS` to a local trusted axe.min.js file for accessibility checks. No rules are disabled.
- Set `ROUNDTRIP` to a new temporary JSON path for both suites to pass the actual editor download into the toolbar test. Otherwise the toolbar test supplies an independent valid list.
- Set `SHOTS` to a dedicated existing screenshot directory to capture the editor and actual toolbar target. Use separate runs, since filenames are reused.

## Observations

- Six Node tests cover canonical HTTP(S), invalid schemes, embedded credentials, restricted destinations, incognito and pending metadata, bounded lists, duplicate and collision handling, ordering, transfers, exact tab targeting and immutable changes.
- The offline file starts in English under a Chinese browser locale. The keyboard path creates a group, retains the draft across language changes, recovers from a bad URL, handles a markup-like title as plain text, reorders both rows, moves a pin both ways, cancels destructive operations and restores a downloaded list. Checks include invalid preferences without losing the list, blocked storage, local reopening, sample isolation, no HTTP requests and widths 960, 1280 and 1440 at 100%, 125% and 200% CSS zoom. This is a layout test, not OS display scaling.
- The extension suite loads the actual manifest into a new persistent profile via Chromium's extension debugging API and triggers the real toolbar action. No permission edits or mock tabs API. It uses intercepted HTTPS fixtures, two native groups in the active window, a second window for a duplicate name and three browser pins. It exercises pin selection, duplicate rejection, ordering, shared and local visibility, same-group focus, exactly one new grouped tab, manual duplicate-name linking, clearing session bindings, reopening, restricted internal pages, unrelated page isolation and actual download comparison. The exported list matches the supplied list. The browser enforces the manifest's private-mode exclusion. Incognito metadata rejection is also unit tested.
- Automated axe checks in the English example, personal editor, Chinese edit dialog and populated toolbar returned no violations. This sample does not establish complete accessibility conformance. There was no assistive technology user study.
- Each editor navigation waits for the application-ready marker and rendered controls. The invalid-language check compares the saved JSON before and after reload, the selected workspace, group title and remaining row count.
- Run the channels sequentially. A toolbar target can lose focus and disappear, including in a single Edge run. The test resolves each native pin before invoking the real action, checks the selection, submits once and observes the saved list through a separate extension document. Each following action verifies the reloaded shelves. A final action checks both ordered URL lists. A missing or incorrect write fails the run.
- If the browser destroys a toolbar target before initialization finishes, the test may invoke the action once more before interacting with any controls. It logs that event. If the target disappears during pin selection, the test can reconstruct an unsubmitted selection once, only with proof that the save click has not run and that the stored book, active source and pinned candidate are unchanged. It does not repeat a save or navigation. A crash, unexpected protocol error or failed assertion is a test failure.
- The tests exercise session clearing and popup recreation. They do not exercise an operating system restart, browser policy deployment or live web service behavior.
