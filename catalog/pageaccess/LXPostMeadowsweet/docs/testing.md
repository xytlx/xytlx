# Testing LXPostMeadowsweet 0.1.0

## Recorded desktop checks

Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1 were used with temporary profiles and original fixtures. The browser binaries ran headless. No live social account was used.

| OS | Browser | Offline HTML | Unpacked MV3 toolbar |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Initial checks | Initial checks |
| Windows 11 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |

Release checks use the current installed browsers. Chrome updated to 159.0.8154.113 during verification. The import test also checks for a locked draft during processing. A separate Edge visit observes startup dismissal before the scan. The offline desktop flow exercises 200% CSS zoom and a long author name.

The six core tests cover intersection semantics, date boundaries and leap days, literal matching, image markers, duplicate source blocks, input limits and saved field selection. Browser tests check English startup with a Chinese locale, Chinese switching, saved query and language recovery, unavailable storage, text-only import, invalid input recovery, original-post navigation, keyboard action search and horizontal overflow at desktop widths. The small desktop check uses a dark color scheme. The supplied preview is the actual English HTML interface.

The extension tests use the browser's real temporary tab grant and the unchanged manifest. A local intercepted fixture includes rendered and hidden posts, nested replies, an avatar, two image posts and a below-the-fold match. Checks cover a changed post, scrolling to an unchanged one, language persistence, saved fields, storage failure and restricted pages. The fixture is synthetic. Site-specific compatibility, macOS, screen reader operation and a formal accessibility conformance review were not tested. Automated axe checks are supplementary.

## Replay

Use Node.js 22 or later. Make Playwright resolvable to Node for the browser scripts and install current desktop Chrome and Edge with support for the extension debugging commands. The browser flags in these tests are for the temporary test profiles only. No test tools are needed to use the product.

Run from an extracted source directory. Replace the quoted paths with absolute paths to the supplied HTML file and the unpacked extension folder. The extension folder must directly contain manifest.json.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path to/LXPostMeadowsweet.html" chrome
node tests/browser.cjs "/path to/LXPostMeadowsweet.html" msedge
node tests/extension.cjs "/path to/unpacked extension" chrome
node tests/extension.cjs "/path to/unpacked extension" msedge
```

If AXE_PATH is provided, it must point to a trusted local axe-core script for extra accessibility checks. Test profiles use the current temporary directory. The scripts do not change the default browser profile.

## Manual smoke check

1. Open the HTML with a fresh profile. Type `light`, enable **With images only** and verify five of twelve sample posts remain.
2. Save the query, reset the filters, reapply it, switch languages and inspect a match. Press Esc to return. Try the three rows in the README and reverse the date bounds to see a recoverable warning.
3. Load the extension unpacked, open an ordinary discussion page and scan from the toolbar. Choose the arrow next to a match below the viewport. Check that the original comes into view. Rescan after changing the visible thread. On restricted pages check that the popup suggests opening an ordinary page.
