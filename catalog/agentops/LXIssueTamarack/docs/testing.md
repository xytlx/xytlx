# Verification • 0.1.0

Tested on Windows 11 (10.0.22631) with Node.js 24.22.3. The HTML ran from a local file with the browser context offline and network requests intercepted. All fixtures were synthetic.

| Platform | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Passed |
| Windows 11 | Chrome 158.0.8127.108 | Passed |
| macOS | Desktop browsers | Untested |

From the source root run:

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXIssueTamarack.html msedge
node tests/browser.cjs LXIssueTamarack.html chrome
```

The first three commands use only Node built-ins. The 11 core checks cover identity, dates, CSV quoting, REST and projected fields, missing records, snapshot order, history, membership, limits, JSON round trips and Markdown escaping. The four adapter checks use real processes, including a live handshake, fragmented UTF-8, English and Chinese requests, malformed input, oversized frames, recovery, CLI help and results. The protocol tests use a local harness. No third-party assistant or online repository was connected.

Browser checks use locally available Playwright 1.62.1 and installed browser channels. The file argument may also be an absolute path. Set AXE_PATH to a local axe-core browser script for the additional automated assertions, or SHOTS to an existing output directory to capture three screenshots. Neither library ships in the release. Tested with axe on the English start screen, scope edit, filtered Chinese list and import error. No reported violations in these checks. This is not a full accessibility audit.

The workflow covers English first use in a Chinese locale, keyboard switching, reload and invalid preferences, unavailable storage, filters, empty results, editing across a language switch, retaining selected files, bad data recovery, multi-file import, difference between replacing and appending, long titles, scope edits, history, download contents and reopening JSON. Effective desktop viewports simulate 100%, 125% and 200% zoom by dividing 960, 1280 and 1440 pixel widths by the scale. This checks reflow and horizontal overflow, without changing browser settings. Screen readers, physical zoom controls, Node.js 20 and macOS were not exercised.
