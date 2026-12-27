# Verification for 0.1.0

Tested on Windows 11 Pro 23H2 (build 22631) with Node.js 24.22.3. No macOS host, mobile browser, remote account, hosted repository, third-party assistant or Node 20 installation was tested. The minimum Node target is 20.

| Desktop browser | Environment | Result |
|---|---|---|
| Chrome 158.0.8127.108 | Windows 11, headless desktop | Passed |
| Edge 159.0.4402.78 | Windows 11, headless desktop | Passed |

## Reproduce

From the source root run these commands. The build and first two suites use only Node built-ins.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXChainTern.html" chrome
node tests/browser.cjs "LXChainTern.html" msedge
```

Use an absolute path instead of the HTML filename to check another copy. The last two commands require Playwright (tested with 1.62.1) and the corresponding desktop browser. To reproduce the accessibility checks, point AXE_PATH to a trusted local copy of axe.min.js (tested with axe-core 4.10.3). The check runs the full default rules when available. It does not certify compliance. Optional CAPTURE_DIR names an existing empty directory for three PNGs. The test overwrites en.png, action.png and zh.png there if set.

- Nine core tests cover graph order, forks, explicit prerequisites, missing and cross-repository matches, cycles versus descendants, draft and review gates, GitHub-style records, inherited bases after earlier merges, close, replay, bounds, input preservation and bilingual output.
- Four adapter tests exercise real Node processes, CLI JSON and Markdown, both languages, initialization, negotiation, ping, discovery, calls, split frames, malformed and oversized lines, errors and recovery. This verifies a raw stdio client.
- Desktop tests open the local file with networking disabled and a Chinese browser locale. They check English first use, keyboard activation, persistence, invalid and blocked storage, language changes during editing and simulation, graph selection, merge/close/undo, missing links and cycles, text escaping, rejected input, manual entry, both downloads and JSON reimport. No HTTP(S) requests were observed. Automated checks cover the example, merge, Chinese, cycle, editor and manual-entry states.
- Layout checks use desktop viewports 960, 1280 and 1440 CSS pixels wide with CSS zoom factors 1, 1.25 and 2. They check document width. These are not physical display scaling tests. The preview uses a 1440 × 900 desktop viewport.

Only synthetic data was used. No GitHub Actions workflow or external integration is required.
