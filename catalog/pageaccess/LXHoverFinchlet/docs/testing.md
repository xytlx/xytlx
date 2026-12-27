# Local test record for 0.1.0

Test date 2026-12-27. Windows 11 23H2, Node.js 24.22.3 and Playwright 1.62.1. Both browser channels ran headless desktop builds with fresh test data and a Simplified Chinese browser locale. macOS has not been tested.

| Desktop browser | Practice file | Loaded MV3 folder |
|---|---|---|
| Chrome 158.0.8127.108 | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed |

## Reproduce

Run from the extracted source root. The core suite uses only Node built-ins. Browser tests require a locally resolvable Playwright package and the installed browsers. Use absolute paths to the single HTML and the unpacked extension directory.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "path/to/LXHoverFinchlet.html" chrome
node tests/browser.cjs "path/to/LXHoverFinchlet.html" msedge
node tests/extension.cjs "path/to/unpacked-extension" chrome
node tests/extension.cjs "path/to/unpacked-extension" msedge
```

Set QA_HTML to the absolute practice file path for additional real tab zoom checks in the extension harness. Set AXE_PATH to a local axe.min.js to include automated accessibility checks. QA_OUT can point to an existing screenshot directory. Extension tests make new profiles under QA_PROFILES or the system temporary directory and leave those profiles in place. They use the browser's test-only extension debugging interface over Playwright's pipe, never a personal browser session. Browsers must support Extensions.loadUnpacked and Extensions.triggerAction for this developer test.

## Evidence and boundaries

- Five core tests cover one-letter groups, key exclusions including composition, language fallback, plain text parsing and dense keycap placement.
- Offline practice ran over file URLs with networking disabled. Tests covered first English view, bilingual switching with active content, another open tab, reload, invalid and denied storage, sample selection, Escape and resume, pagination, invalid lines, empty data, invalid UTF-8, appending a file, long strings, inert markup and the install dialog. Desktop reference widths were 960, 1280 and 1440 with effective CSS viewports for 100%, 125% and 200% in each language. The first English and selected Chinese practice screens passed the automated axe checks. These checks do not establish full accessibility compliance.
- Each real browser loaded the unpacked extension with CDP. The toolbar action targeted a tab on an intercepted test origin with the supplied trail fixture. A second tab remained untouched. Checks covered the action title on a restricted page, badge reset, JS menu entry and leave, a referenced description, title text, no click or submit in the fixture, modifier handling, editors, dynamic visibility, scrolling, dense pagination, empty pages, repeated invocation, language changes by keyboard, invalid preferences and simulated storage failure. At 1440 desktop width both the extension and the practice page ran at actual browser zoom of 125% and 200% before returning to 100%.
- The tests drive the actual action through a browser API. They do not certify the vendor's installation UI, every web framework, hardware IMEs or screen readers. For a manual check, load the folder, use a trusted page with a titled link, type its letter, then press Esc. Confirm the location stays unchanged and the hint disappears.
