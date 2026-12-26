# Building and testing 0.1.0

## Reproduce

From the project directory, use Node.js 24. The builder takes an optional output file path and otherwise writes LXFeedTerrace.html here. No server or package installation is needed for building or core tests.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXFeedTerrace.html msedge
node tests/browser.cjs LXFeedTerrace.html chrome
```

For browser tests, use installed desktop channels and make Playwright available to Node through local module resolution or NODE_PATH. The second command-line argument to the browser script selects the channel. You can replace the HTML argument with the absolute path of a distribution copy.

The script loads axe-core from the local axe-core package or AXE_PATH pointing to axe.min.js. Set REQUIRE_AXE to 1 to fail on an unavailable audit library. Without that setting the script reports a skipped audit if it cannot find the library. No test dependency is embedded in the distributed app.

## Local verification

The build and core tests ran under Node.js 24.22.3. Browser automation used Playwright 1.62.1 and axe-core 4.10.3 with separate offline browser contexts.

| OS | Browser | Result |
| --- | --- | --- |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Passed offline file workflow |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Passed offline file workflow |
| macOS | Desktop browsers | Untested |

- Core tests cover nested paths, name collisions, literal suffixes, Unicode equivalence, mixed branches, unfiled feeds, empty leaves, XML escaping, limits, repeated placements, comparison and URL rejection.
- The browser suite checks both languages at 960, 1280 and 1440 CSS pixels wide, plus 720 × 500 CSS pixels as a layout equivalent for 200% zoom on 1440 × 1000. It exercises keyboard import and export, batch processing, a synthetic file drop, the built-in example, reimport, a deliberately removed entry and rejected inputs. Downloaded XML is checked directly.
- A fresh context with a Chinese locale starts in English. Explicit language selection survives reopening in that context. Invalid preferences and blocked storage fall back to English. Switching languages preserves imported labels and output settings.
- The test checks for page errors and outbound requests. Browser-internal download interfaces are excluded. Automated axe scans reported zero violations on both sample languages and the Simplified Chinese difference view. These checks do not certify full accessibility or replace user testing.

## Check an external reader

Keep a backup. Use a disposable reader profile with network access disabled. Export the sample, import the copy into the reader, export again, and choose **Compare file** in the original view. Verify both the number of entries and repeated URLs. A reader may remove folders, rewrite titles or combine repeated URLs. Reader compatibility is outside the automated page tests.
