# Build and test

## Rebuild

Use Node.js 24 or later. From the top of the extracted source directory run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The builder reads the HTML shell, scripts, stylesheet, language dictionary, license and SVG using Node's standard library. It writes LXEditArbor.html with LF endings. It has no install step and does not fetch dependencies. Compare the resulting file's SHA-256 with SHA256SUMS.txt from the same release.

## Offline desktop checks

Use installed Microsoft Edge and Google Chrome. The test runner needs Playwright available to Node, either through module resolution or an existing NODE_PATH. For accessibility checks, make axe-core available the same way or set AXE_PATH to an existing axe.min.js. When neither is available the runner explicitly reports that it skipped axe. A release check requires the accessibility pass.

```sh
node tests/browser.cjs LXEditArbor.html msedge
node tests/browser.cjs LXEditArbor.html chrome
```

The first argument can also be the absolute path of the standalone download. The runner opens a local file in a fresh offline context with a Chinese browser locale. It uses generated files, checks the actual downloads and closes its own browser. It never uses a daily browser profile.

| Check | What to verify |
| --- | --- |
| Parsing and recovery | All five marks, mixed decisions, multiline text, BOM and line endings, incomplete or nested delimiters, protected code, preserved fragments and randomized input |
| First run | English, working example, activation from the keyboard, a reversible decision and a fully reviewed example |
| Languages | Switch both ways, preserve selection and decisions, open another page, recover from blocked storage or an invalid preference |
| Input | Paste, cancel, reopen, import duplicate names, reject invalid UTF-8 or excessive line counts without losing prior files |
| Output | A pending log, resolved clean text and decision log, multi-file ZIP names, payloads and CRCs, literal HTML and code, and an empty download |
| Layout | Desktop widths of 1440, 1280 and 960 CSS pixels and a 720 × 500 viewport equivalent to 1440 × 1000 at 200% zoom |
| Accessibility | Automated axe checks in both languages, including help, paste, empty, warning and export views. Check keyboard operation and visually inspect clipped text and focus separately. |

The 0.1.0 checks used Windows 11, Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Automated checks do not establish full accessibility conformance. macOS and Safari have not been tested.
