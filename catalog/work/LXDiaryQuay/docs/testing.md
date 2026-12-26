# Testing LXDiaryQuay 0.1.0

## Reproduce

Use Node.js 22 or later. The build and core tests need no package installation. For the browser suite, make Playwright and axe-core available to Node through a separate development environment, for example via NODE_PATH. Use installed desktop browsers with the indicated channels. From the source root in PowerShell, run the following commands.

```powershell
node --test tests/core.cjs
node build.cjs
$entry = (Resolve-Path ./LXDiaryQuay.html).Path
node tests/browser.cjs "$entry" msedge
node tests/browser.cjs "$entry" chrome
```

To check a distribution, set `$entry` to the absolute path of its HTML file. The browser suite loads a local file in a fresh offline context with a Chinese browser locale. It fails on page exceptions, HTTP requests or axe violations in the audited states. The files in the suite are fictional.

## Recorded desktop checks

| System | Browser | Scope | Result |
| --- | --- | --- | --- |
| Windows 11 x64, build 22631 | Edge 159.0.4402.78 | Offline desktop suite | Passed |
| Windows 11 x64, build 22631 | Chrome 158.0.8127.108 | Offline desktop suite | Passed |
| macOS | Desktop browsers | No Mac used | Untested |

Tools used were Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Browser automation uses headless vendor channels. The 720 × 500 CSS viewport represents the layout space at 200% on a 1440 × 1000 page. Browser chrome, operating system dialogs and native zoom controls were outside the check.

- Core tests cover mixed calendar components, nested records, broken structure, folding inside a UTF-8 character, quoted parameters, escapes, timestamps, invalid dates, repeated UIDs, limits, search, literal Markdown, ZIP filenames, offsets and CRC values.
- The browser suite exercises sample navigation, multi-file selection, a drop event, date and source filtering, empty results, error recovery, both download formats, clearing, duplicate names and pagination. It checks a batch of 122 matching entries beyond the initial page.
- It checks English first use, switching in both directions, reloads, invalid preferences and blocked storage. It exercises Tab, Enter, Escape and an arrow key and measures layouts at 1440, 1280, 960 and 720 CSS pixels.
- Automated accessibility checks cover both languages, the guide, loaded entries and the empty view. They do not establish full accessibility compliance or substitute for screen reader testing.

## Manual check

Open a local copy, search the sample for `lake` and check for four results. Save the ZIP and extract it. Expect four independent Markdown documents with source fields. Clear filters, select October 24 and compare its two entries. Open a calendar containing only events and check that the previous journal stays available. Reload the page and verify that only the language choice persists.
