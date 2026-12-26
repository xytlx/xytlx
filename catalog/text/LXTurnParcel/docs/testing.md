# Testing LXTurnParcel 0.1.0

## Rebuild

Use Node.js 24 from the extracted source root. The build inlines the original styles, scripts, translations, SVG and license. The source and release contain the same HTML file. No installer, package installation or network access is needed for the build or core suite.

```sh
node build.cjs
node --test tests/core.cjs
```

## Browser checks

Provide Playwright 1.62.1, Chrome and Microsoft Edge separately for testing. Make Playwright resolvable by Node through the local module search path or `NODE_PATH`. Make axe-core 4.10.3 resolvable in the same way or set `AXE_PATH` to its local `axe.min.js` file. The tests report a skip when axe is unavailable. Pass an absolute path to the standalone file. For example, in PowerShell run the following from the source directory.

```powershell
$file = (Resolve-Path ./LXTurnParcel.html).Path
node tests/browser.cjs "$file" msedge
node tests/browser.cjs "$file" chrome
```

Omit the channel to run both. The browser suite uses headless browser channels and a fresh offline context. It exercises native file selection through Playwright, reads real downloads and intercepts clipboard writes to inspect both MIME payloads without changing the host clipboard. A rejected write exercises the selectable manual fallback. Optionally set `SCREEN_DIR` to an existing folder for screenshots of synthetic examples.

## Verification scope

The following checks passed on Windows 11 build 22631 using Node.js 24.22.3. The core suite has 15 tests. Each browser run checks 960, 1280 and 1440 CSS pixels, plus a 720 × 500 CSS viewport representing the available space at 200% on a 1440 × 1000 desktop.

| Operating system | Browser | Evidence |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Offline workflow, export, language and layout checks. No axe violations in the six tested states. |
| Windows 11 | Chrome 158.0.8127.108 | Offline workflow, export, language and layout checks. No axe violations in the six tested states. |
| macOS | Desktop browsers | Not tested on hardware. |

- Check English on a new profile with a Chinese locale, both switch directions, reload, invalid preferences and unavailable storage.
- Load the working example. Edit a speaker, remove a line, uncheck a turn, hide labels and inspect the exported Markdown and clipboard contents.
- Round-trip Unicode text with nested lists, pipe tables, escaped separators, role labels inside quotes and code, and mixed fence lengths. Check that raw markup stays inert in the app.
- Merge local inputs and verify the downloaded text. Reject empty, malformed and oversized input without changing the current draft. Cancel replacement, clear a draft and restore the example.
- Check keyboard focus, activation and dismissal, the narrow edit dialog and overflow. Check both language views, empty state, narrow views and the editor with axe-core.

The viewport check does not change physical display settings. Screen readers, system clipboard integration and paste fidelity in external editors require separate manual checks. Automated accessibility checks do not establish full conformance.
