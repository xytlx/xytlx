# Verification of 0.1.0

The following checks ran on Windows 11 desktop with Node.js 24.22.3 and Playwright 1.62.1. Browser checks used fresh headless contexts, a Chinese browser locale, offline mode and synthetic inputs. No personal profile was used.

| Platform | Browser | Offline HTML | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

## Reproduction

Run from the extracted source root. Node.js 20+ suffices for the first two commands. Browser tests require Playwright accessible to Node, installed desktop browsers and support for the debugging protocol's extension loading and toolbar actions. Use absolute paths for a separately downloaded HTML file and an extracted extension directory.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXProseThicket.html chrome
node tests/browser.cjs LXProseThicket.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

- **Core** — 11 passing tests for normalized English words, Unicode offsets, Han matches, openings, transitions, nested and overlapping runs, minimum frequency, literal exclusions, reports, common English pairs and bounds.
- **HTML** — loaded the local file and exercised sample navigation, focus and Enter, draft and file import, cancellation, empty and overlong input, invalid UTF-8, recovery, filters, ignored phrases, re-opening a draft, highlight removal, report content, default English, switching during editing and review, remembered preferences, invalid and disabled storage. Checked horizontal overflow at 960, 1280 and 1440 pixels with CSS zoom factors 1, 1.25 and 2. These are layout simulations, not native browser zoom shortcuts.
- **Accessibility** — axe-core ran without disabled rules on the English sample and Chinese file review in both browsers. A separate Chrome check covered the editor, error, installation help, filter controls and a long word. No violations were reported in these states. These checks are not a full accessibility certification. To include the two main scans, set LX_AXE to a trusted local axe.min.js before running the HTML test.
- **Extension** — loaded the unpacked directory via the browser debugging protocol, invoked the toolbar action on offline synthetic pages and inspected real highlight ranges and the panel. Verified partial text selection, inline markup, excluded controls and hidden content, other-tab isolation, repeated navigation, report download, stale content recovery, invalid and unavailable storage, Escape, removal of the panel and preservation of page content and unrelated highlights. A browser-managed page returned the expected restriction badge.

## Manual checks

Open the HTML, change the minimum, restore a hidden phrase and read the report. On a non-sensitive regular page, select two paragraphs, invoke the extension and use the panel arrows. Check the opposite placement button if text lies underneath. Closing should leave the article unchanged. Dynamic layouts, frames and custom controls can prevent complete coverage. No macOS hardware, live third-party websites, screen readers or store installation were tested.
