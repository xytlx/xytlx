# Testing 0.1.0

Local checks on 2026-12-28 used Windows 11 Pro, Node 24.22.3 and Playwright 1.62.1. Browser test dependencies are development tools only. The offline page and extension have no runtime dependency beyond the browser.

| OS | Desktop browser | Standalone file | Real MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

## Repeat

Use Node 20+ in the extracted source root. Build and core tests need only Node. For browser tests make Playwright available to Node and install the selected desktop browser separately. Use a current version supporting the CDP Extensions domain. Set AXE_PATH to a local axe.min.js for the optional automated accessibility check. This run used axe-core 4.10.3. Browser tests launch fresh, headless, offline contexts. Set TEMP, TMP and TMPDIR to a dedicated test location. Explicit temporary extension profiles are left there for inspection.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXMaskPlover.html>" chrome
node tests/browser.cjs "<absolute path to LXMaskPlover.html>" msedge
node tests/extension.cjs "<absolute path to extracted extension folder>" chrome
node tests/extension.cjs "<absolute path to extracted extension folder>" msedge
```

Use the standalone HTML from the distribution and the directory holding manifest.json from the extension archive. Set PLOVER_SHOTS to an existing empty directory to capture the English and Chinese reader views and the actual action on a fictional article.

## Evidence and boundaries

- Six core tests exercise paired and unclosed tags, line breaks, punctuation and Unicode offsets, overlapping matches, paragraph scope, strict rule validation, caps, locale fallback and storage denial.
- Both desktop browsers opened the standalone file using file URLs with outbound web requests blocked. The checks covered English first with a Chinese locale, switching, reopening, invalid and unavailable preferences, translated samples, keyboard operation, draft preservation, custom input, file rejection and recovery, literal markup, download and reimport of the actual JSON. Both languages were checked at 960, 1280 and 1440 pixels with CSS zoom 100%, 125% and 200%. These are desktop layout checks, not OS scaling tests. Automated axe checks on the main reading views found no violations. This does not establish full accessibility conformance. No human screen reader study was performed.
- Extensions.loadUnpacked installed the unmodified manifest in a temporary profile. Extensions.triggerAction invoked the toolbar action on a local synthetic HTTPS response. CDP drove the real popup. Four masks appeared, only one opened and the other tab retained its exact original body. Checks covered keyboard reveal, re-cover, pause/resume, paragraph mode, restoration of the original node and link listener, opt-in persistence and removal, rule JSON paste, restricted browser page, recovery on a regular page, storage denial, and rejected rescans preserving prior choices. Tests also exclude forms, editable and hidden content, password fields, linked text and frames.
- No personal pages, live accounts, store distribution, remote publication, mobile browsers, macOS hardware, native extension installation dialogs or OS file associations were tested. The preview and all examples use original synthetic material.
