# Rebuild and test 0.1.0

## Build

Use Node.js 22 or newer in the extracted source directory. No package installation is required to build the app or run the core suite.

```sh
node --test tests/core.cjs
node build.cjs
```

The builder writes LXOwnerBough.html alongside build.cjs. An optional first argument selects a separate output directory. It reads UTF-8 sources and uses LF endings. Compare the rebuilt bytes to the HTML digest in SHA256SUMS.txt.

## Desktop browser tests

Provide Playwright through local module resolution or NODE_PATH and install the target desktop browsers separately. For automated accessibility checks, make axe-core resolvable or set AXE_PATH to your local axe.min.js. The runner reports a skip when the library is unavailable. Set CAPTURE_DIR to an existing private directory to save the three screenshots.

```sh
node tests/browser.cjs LXOwnerBough.html msedge
node tests/browser.cjs LXOwnerBough.html chrome
```

The runner uses a temporary browser profile with networking disabled. It opens a local file URL and checks the example, actual file choosers, multiple path lists, keyboard activation, folder state, language switching, reopening, invalid preferences, blocked storage, invalid UTF-8, recovery, text safety, paging, long paths, five-digit line numbers and the contents of downloaded JSON. It compares 10,000 exported paths against their input order. Screen widths include 960, 1280 and 1440 CSS pixels. A 720 by 500 CSS viewport represents the layout space of a 1440 by 1000 window at 200% zoom.

## Local results

Tests used Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. The core suite checks precedence, clears, comment handling, glob depth, escaping, case, syntax uncertainty, path safety and limits.

| Operating system | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Offline suite passed |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Offline suite passed |
| macOS | Desktop browsers | Untested |

Automated scans covered the English and Simplified Chinese example, the Simplified Chinese editor and an English batch with diagnostics. No violations were reported in those scans. Automated checks do not establish full accessibility conformance. No remote repository, server-side matcher or identity lookup was used.

## Manual smoke test

1. Disconnect from the network, open the HTML and check that the first example file has lines 2, 3 and 4 in its trace.
2. Filter to Unowned and compare an empty assignment with no match. Switch languages and verify the selection persists.
3. Open Edit inputs. Clear both fields and preview to trigger recovery guidance. Paste a rule and two paths, preview again and export. Open the saved JSON and verify both rows.
4. Reload. Only the language should persist. To test first use again, use a new temporary browser profile.
