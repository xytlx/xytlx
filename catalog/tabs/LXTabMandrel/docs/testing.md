# Verification for 0.1.0

On 2026-12-26 we exercised the offline file and the unpacked extension with isolated, headless desktop browser profiles and synthetic data only. There was no access to an everyday browser profile.

| OS | Browser | Observed results |
| --- | --- | --- |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Offline app and native grouping passed |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Offline app and native grouping passed |
| macOS | Desktop Chrome and Edge | Not tested |

## Repeat the checks

Run in the extracted source directory with Node.js 20+ (tested on 24.22.3). The build and core tests use only Node built-ins. Integration tests also need a separately installed, resolvable Playwright package (tested on 1.62.1) and compatible Chrome and Edge channels with the CDP extension debugging methods. Pass the absolute HTML and extracted extension folder paths for a release comparison. The commands below use the source equivalents.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXTabMandrel.html chrome
node tests/browser.cjs LXTabMandrel.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

- **Core** checks label boundaries, priority, case and IDN normalization, validation and JSON round trips, ambiguity, shared-group protection and permissions.
- **Offline** exercises the sample and pasted input, filters, keyboard entry and dismissal, invalid and conflicting rules, import cancellation and replacement, export content, empty and long values. It checks English on a Chinese browser locale, both language directions, preservation of a draft, reload, invalid preference and blocked storage. Desktop widths of 960, 1280 and 1440 CSS pixels use 100%, 125% and 200% CSS zoom. Additional reduced viewport widths check the space available under desktop zoom. These are layout tests, not physical display scaling tests.
- **Accessibility** used axe-core 4.10.3, supplied separately with the AXE_PATH environment variable pointing to axe.min.js. No violations were reported for the tested offline views including the review drawer and help. Keyboard paths and the review dialog's accessible name were also inspected. This is not a full accessibility certification or a screen reader study.
- **Extension** loads the real unpacked MV3 directory in a temporary context and triggers the toolbar action. HTTP requests use local synthetic fixtures while the browser is offline. The test creates two windows, a pinned tab, a special page and a pre-existing yellow group. It checks cancellation, stale preview refusal, five moved tabs in three native groups, four unchanged tabs and an untouched second window via browser APIs. Undo restores the previous membership and group color. A separate undo skips a tab after a cross-domain navigation. The test also checks language persistence and absence of fixture-only hosts and old group titles in local storage.
- **Manual scope** covers a walkthrough of the instructions and rendered screens. No browser store submission, remote download, managed-browser policy, cloud synchronization, private browsing or live third-party page was tested. Concurrent tab changes cannot be made atomic by the grouping API.
