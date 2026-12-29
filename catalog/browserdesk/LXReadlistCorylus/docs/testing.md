# Testing 0.1.0

## Scope and observations

Local checks on 2026-12-29 used Windows 11 (10.0.22631), Node.js 24.22.3 and installed desktop browsers in isolated headless profiles. A Chinese browser locale exercised English first use.

| Browser | Standalone HTML | Unpacked MV3 extension |
| --- | --- | --- |
| Chrome 159.0.8154.113 | Offline files, language and recovery | Toolbar launch and native reading list round trip |
| Edge 159.0.4402.78 | Offline files, language and recovery | Toolbar launch and native reading list round trip |

Both tested builds exposed the API. A live browser query independently confirmed saved values. Edge compatibility is version-specific. The browser's own sidebar, signed-in sync, managed policies, Brave and macOS were not verified. These are functional and layout checks, with no claim of full accessibility conformance or participant testing.

The core suite checks canonical URL matching including fragments and queries, independent title and read conflicts, safe field selection, malformed or oversized files, duplicate rejection, partial failures and embedded content hashes. The browser checks cover real downloads, new selections, conflict review, reopening a merged result, invalid input recovery, search, status filtering, pagination, long titles, light and dark themes, keyboard focus, language switching, restart, bad preferences and blocked storage. Test pages run offline and fail on observed HTTP(S) requests.

The extension test loads the manifest unchanged, waits for the toolbar listener and triggers the browser action. It seeds only the fresh test profile. It backs up a list, cancels a proposed write, changes one native item outside the preview and verifies that the changed item is protected while another succeeds. It restores the expected baseline, retries, switches to file mode and verifies that the browser data did not change. A subsequent backup restore includes a new article and preserves intervening entries. A separate Chrome check exercised 120 additions and simulated an absent API for file-mode fallback.

## Reproduce

Use a clean source folder and Node.js 22 or newer. Build and core checks use only Node built-ins. Browser tests require an existing Playwright installation resolvable by Node, both browser channels, a writable temporary directory and permission to use temporary extension debugging. Do not use a personal profile. Browser processes and profiles are created by the tests. A browser that keeps a lock after closing may leave a disposable directory in the test temp folder.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXReadlistCorylus.html" chrome
node tests/browser.cjs "LXReadlistCorylus.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

You can replace the path arguments with the full path of the release HTML and the root of the extracted extension ZIP. The test prints the browser version and whether the native API was exposed. If Edge lacks it, only the file workflow is checked there.

## Manual cross-check

1. Open the HTML offline. Choose all four new sample articles and one conflict. Switch languages, verify the five selections remain, then export. Reopen the result as the current file and check for 12 articles. Replacing the incoming file with a duplicate URL should show an error without discarding the last valid comparison.
2. In an empty test profile load the extension using the README. Read the browser list. Save a backup, then import the exported sample. Choose one addition, review and cancel. Read again and check that the list is unchanged. Repeat and confirm. A fresh backup should contain exactly one new URL with the selected title and read status.
3. Change that entry's title and Boolean read flag in a copy of the backup. Compare it against the browser, select it and confirm. Verify the next backup. An unchanged backup should produce no selectable conflicts. Restore the prior values from the first matching backup if desired.
