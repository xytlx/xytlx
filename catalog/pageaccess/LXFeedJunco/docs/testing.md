# Desktop verification for 0.1.0

Local runs on 2026-12-29 used Windows 11 (build 22631), Node.js 24.22.3 and Playwright 1.62.1 with the installed desktop browser channels in headless mode. Both were run offline with isolated data. The page fixture is original HTML served through request interception at a reserved example address.

| Platform | Browser | Standalone | Unpacked extension |
| --- | --- | --- | --- |
| Windows 11 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Desktop browsers | Untested | Untested |

Six Node tests cover exact positive and negative labels, independent rules, host-qualified protection, input fidelity, error limits and permission scope. The offline test opens the real file and checks zero HTTP(S) requests, both languages from a Chinese locale, explicit preference persistence, invalid preference and missing storage, action search and focus return, preview, protection, fold/restore, malformed input recovery, file input and exported JSON. It checks horizontal fit at desktop widths 1440 and 820, plus a 150% CSS zoom check. The English image comes from that run.

The extension test loads the unchanged manifest and invokes its toolbar action through the browser's test protocol. It checks the original DOM before and after, including an existing important display style. It exercises popup reopen, list protection, separate rules, dynamic changes before folding, rescan, empty results, language fallback and storage denial. Cases include adjacent handles and badges, plain author links, ambiguous bylines, nested label text, hidden or transparent labels, quotes, body text and a browser-internal page. A test for incorrect account concatenation and transparent labels failed before the fix and passed afterwards.

These checks cover synthetic layouts. No logged-in sites, production feeds, assistive technology or physical macOS devices were used.

## Repeat

Run from the extracted source root. Use Node.js 22+ for the build and core tests. For the two browser drivers make Playwright available to Node and install current desktop Chrome and Edge with test protocol support for loading an unpacked extension and triggering its action. Playwright is used only in tests.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXFeedJunco.html" chrome
node tests/browser.cjs "LXFeedJunco.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

The first argument of each browser driver can also be an absolute path to a separately distributed file or unpacked extension directory. Use a private temporary directory for browser profiles. The extension test enables development debugging only in its fresh browser profile, which is removed after the test.

For a manual check, open the sample, protect Tide Wire and inspect the count. Folding should leave five posts visible and three folded. Restore them. Try importing a malformed row, correct it and download JSON. For an extension check, open a local HTTP test page with the two cards below. Only the first card should match. Fold it and reopen the extension to restore it.

```html
<article><header><b class="handle">@lake</b><span class="badge">Bot</span></header><p>High tide</p></article>
<article><header><b class="handle">@fern</b></header><p>Bot in text only</p></article>
```
