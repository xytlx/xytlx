# Build and test

Run from the project root. The app itself needs only the HTML file. Node.js 24 was used for the build and tests. No browser library is loaded by the app.

```sh
node build.cjs
node --test tests/core.cjs
```

The build reads the templates, both SVGs, scripts, translations and license, and replaces LXCitePebble.html. A fresh build from the same source should reproduce the checked-in bytes.

## Desktop browser checks

Use a separate test environment with Playwright 1.62.1, axe-core 4.10.3, Chrome and Edge available. Make the modules resolvable by Node, for example via NODE_PATH. Alternatively set AXE_PATH to a local axe.min.js. Without axe-core the runner reports that it skipped the accessibility scans. A full audit requires the six axe status lines for each browser.

PowerShell commands for the checked-in file are shown below. Substitute an absolute path to test a release copy.

```powershell
$html = (Resolve-Path ./LXCitePebble.html).Path
node tests/browser.cjs "$html" chrome
node tests/browser.cjs "$html" msedge
```

The tests use isolated offline browser contexts and generated inputs. They do not use your active browser profile or read the system clipboard. Set CAPTURE_DIR to an existing directory to save three screenshots. Leave it unset to avoid writing images.

## Verification record for 0.1.0

| System | Browser | Evidence |
| --- | --- | --- |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Offline file workflow and six axe scans passed |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Offline file workflow and six axe scans passed |
| macOS | No browser tested | No Mac hardware verification |

- The 14 core tests cover identifier rules, version differences, input and record ordinals, quoted and multiline fields, malformed files, repeated keys, no usable records, record limits, formula-like values and CSV structure.
- The five-entry example should yield two matches, two unmatched items and one item needing information. A separate eight-line batch against three exports yields three, three and two, respectively. Its first match has two distinct sources.
- Browser tests check English startup with a Chinese browser locale, switching both ways, selected filters, expanded evidence, preference on reopening, invalid settings, storage denial, keyboard activation, reset cancellation, simulated file drop, same-name files, bad encodings, failed replacement, pagination and downloaded CSV contents. A synthetic paste exercises 5,000 entries and the 5,001-entry warning.
- Layout checks include 960, 1280 and 1440 CSS pixels wide and a 720 × 500 CSS pixel viewport equivalent to a 1440 × 1000 desktop at 200% zoom. The latter is a viewport simulation. Each language gets an axe scan on the initial view, example results and expanded evidence at the smaller viewport. Automated checks cover only the tested states and do not certify accessibility or screen-reader compatibility.
