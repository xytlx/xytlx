# Desktop and protocol verification

Version 0.1.0 was exercised on Windows 11 Pro 10.0.22631 with Node.js 24.22.3 and Playwright 1.62.1. Tests use invented directories and filenames. Both platform models were exercised as string transformations. No real launcher was probed.

| Environment | Verified |
| --- | --- |
| Windows, Chrome 158.0.8127.108 | Offline file URL, English and Chinese, keyboard, import and downloads, 960/1280/1440 CSS pixels and separate native zoom runs at 125% and 200% |
| Windows, Edge 159.0.4402.78 | Same desktop checks with isolated browser state |
| Node on Windows | 12 core and 5 CLI / real stdio process tests |
| macOS | No native session tested |

From the source directory run the following with Node 20 or newer. The first three commands require no additional packages.

~~~text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXPathHyssop.html>" chrome
node tests/browser.cjs "<absolute path to LXPathHyssop.html>" msedge
~~~

Browser tests require Playwright available to Node and the named browser already installed. They create isolated test profiles under the temporary directory. Native zoom uses Chromium test profile preferences and checks observed viewport scaling. Set AXE_FILE to a trusted local axe.min.js for axe-core scans. With 4.10.3, no violations were reported in the two tested main views. This is a limited automated check. Set SHOTS to a dedicated existing test output directory to write en.png, action.png and zh.png. For a separate unpacked adapter, set ADAPTER_DIR to its directory before running the adapter tests.

## Acceptance examples

- Windows suffix preference is evaluated inside each directory. Removing .CMD from the simulated list excludes a known .cmd launcher. An explicit .exe name still searches for that file. Also check quoted semicolons, case, UNC paths, duplicates and spaces.
- POSIX comparisons preserve case. Earlier unknown entries reduce confidence. Trials preserve the baseline. Masked reports must omit original names.
- The real child process negotiates a version, handles a notification, ping, discovery, split UTF-8, malformed and oversized messages, recovery and calls in both languages. CLI tests read stdin, including pretty JSON. No third-party assistant client was configured.
- The browser suite uses an offline Chinese-locale context, checks English default, explicit changes, reload, invalid preference, blocked storage, alerts, clear protection, replacing a preview, multi-step undo, malformed JSON, imported data, escaped markup, long paths and both masked and raw downloads. It checks for network requests and page errors.
- For a manual check, open the Windows sample, choose Try terminal first and confirm both lanes show the same launcher. Undo restores the missing match. Under Details inspect the peer ranks. Clear the form and import an exported case to resume its latest preview.
