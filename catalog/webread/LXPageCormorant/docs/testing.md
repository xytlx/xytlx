# LXPageCormorant 0.1.0 verification

The following checks ran locally on 2026-12-29 on Windows 11 (build 22631), Node.js 24.22.3 and Playwright 1.62.1. Desktop tests used real headless browser channels with temporary profiles and an offline, original web fixture.

| Desktop browser | Standalone file | Unpacked MV3 |
| --- | --- | --- |
| Google Chrome 159.0.8154.113 on Windows | Passed | Passed |
| Microsoft Edge 159.0.4402.78 on Windows | Passed | Passed |
| macOS desktop browsers | Untested | Untested |

## Repeat

From the source root, use Node.js 22 or later. The build and six core tests use built-in modules. For browser tests, Playwright must be resolvable from Node and the corresponding desktop browser must already be available. The extension checks use browser support for loading unpacked extensions and triggering toolbar actions through the DevTools protocol in an isolated profile.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXPageCormorant.html chrome
node tests/browser.cjs LXPageCormorant.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

To test the release files, replace the HTML argument with the absolute path to the standalone file. Extract the extension ZIP, then pass the absolute path of its manifest directory in place of `extension`. Quote paths containing spaces.

- Core tests check page boundaries, resizing with duplicate values, item identity, acceptance of insertions, invalid numbers, every size from 1 to 100, text limits and language fallback.
- The standalone tests start with a Chinese browser locale and verify English first use, a manual switch, reload, invalid and blocked preferences, empty and excessive input, draft retention, HTML-like text, page numbers, bookmarks, text download contents, action search and keyboard focus. The test observes page HTTP(S) requests. No such requests were observed.
- The extension suite loads the actual manifest and invokes the browser action against a synthetic top-level page. It exercises selection, keyboard selection, invalid size and page input, moving the panel, manual paging, new rows at both ends, explicit acceptance, site click handlers and styles after restore, language persistence and fallback, suspicious positioning, virtualized classes, removal and text replacement. No extra page requests were observed in this fixture.
- Supplementary Chrome checks included a simulated storage failure in a separate content-script harness and releasing a detached list. The standalone English light view, Chinese dark view and editor returned no axe violations in the sampled states. Keyboard focus, desktop widths from 800 to 1440 pixels and a 200% CSS zoom case with long Chinese input were also inspected. These checks do not establish WCAG compliance.

## Manual checks

1. Open the HTML, try an invalid page, then enter a valid number. Bookmark an item and save it. Compare the downloaded text to the item. With Alt + / search for Next on a non-final page. Enter should focus Next without changing the page. Esc in search should restore focus.
2. Load the unpacked extension as described in the README. On a regular page with a simple list of at least six rows, set the size to two, choose a row and check the outline. Start paging. Check that only two rows appear, jump to another page, then press Esc and check that the rows and links work again.
3. If an item is inserted while paging, check that it stays out of the current batch until explicitly included. A change to the content of an existing row can stop paging. No real social platform, account or production feed was tested. Compatibility and network activity depend on the site.
