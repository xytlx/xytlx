# Desktop verification · 0.1.0

Tests used isolated browser profiles on Windows 11 (build 22631) and synthetic content on 2026-12-29. Node.js 24.22.3 ran the build and test scripts.

| OS | Browser | Standalone HTML | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 and 159.0.8154.113 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome, Edge | Untested | Untested |

## Repeat the automated checks

In the source folder, use Node.js 22 or newer. The build and six core checks require only built-in modules. The integration scripts need Playwright available to Node, current installed desktop Chrome and Edge, and permission to launch isolated test profiles. Run in a disposable test environment. The extension script creates a fresh temporary profile per run. It uses browser extension debugging only in that temporary process.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXTabGrevillea.html" chrome
node tests/browser.cjs "LXTabGrevillea.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

For a downloaded package, substitute the absolute HTML path and the directory containing the extracted manifest. The HTML test opens a local file with the network offline, supplies pasted text and UTF-8 files, rejects a binary fixture, checks literal rendering, scope, case, navigation, passage preview and the saved export. It checks English startup in a Chinese browser locale, both switch directions, reload, invalid and unavailable storage, action search and focus, accessible names, long titles and a larger desktop text size.

The extension test uses the browser's own toolbar action and an unmodified manifest. Requests to the test origin are fulfilled locally by the automation runner. It opens the workspace from the popup, checks that it starts empty, then grants access separately. Two added pages yield four hits for the test word. The other pages stay outside the results. The script checks form, hidden and editing exclusions, blocked content, repeated adds, locale sharing, exact selection across inline nodes, scroll and focus in two tabs, and stale snapshot removal on text change, reload and close.

These tests cover selected desktop behaviors. They do not certify every site, operating system, assistive technology, browser policy, or earlier browser release.

## Manual check

Open the standalone HTML. The four samples contain eight occurrences of **tide**. Deselect one page, move between results, open a passage, close with Escape and export. Try a missing word and recover by editing the query. Open Alt + /, type **export** with matches present and press Enter to focus the export button.

Load the unpacked extension in a clean profile. Visit two ordinary articles with a shared term. Add one tab at a time, open search and check the selected pages. Choose a result and **Locate in tab**. Verify that the browser returns to the right occurrence. Reload that article and verify the old snapshot disappears. Add it again to refresh the search.
