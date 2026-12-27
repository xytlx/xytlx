# Testing 0.1.0

Tested locally on 2026-12-27. The fixtures contain synthetic code. The browser runs used isolated, offline Playwright contexts and file URLs. No user browser profile or MCP client configuration is required.

| Platform | Environment | Observed result |
| --- | --- | --- |
| Windows 11 23H2 | Node.js 24.22.3 | Core and spawned stdio tests passed |
| Windows 11 23H2 | Edge 159.0.4402.78, headless | Desktop workflow and file download passed |
| Windows 11 23H2 | Chrome 158.0.8127.108, headless | Desktop workflow and file download passed |
| macOS | Desktop browsers | Not tested on macOS |

Node 20 is the intended minimum, not a separately tested runtime here. No external assistant client, screen reader or mobile device was tested. The preview is the English sample in Edge.

## Reproduce from an extracted source folder

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node adapter/main.cjs --demo
node tests/browser.cjs "<absolute path to LXRemarkWinnow.html>" msedge
node tests/browser.cjs "<absolute path to LXRemarkWinnow.html>" chrome
```

Replace the path argument with the actual HTML path. The browser suite uses Playwright 1.62.1 resolvable by Node and the installed browser channels. To audit, set WINNOW_AXE to the path of a trusted local axe-core script before running the browser tests. To collect screenshots set WINNOW_SHOTS to an existing output directory. To test a separately extracted adapter set WINNOW_ADAPTER to its absolute main.cjs path.

- Core checks include overlapping signals, repeated and distinct lines, exact action matches, false positives, directives and protection of adjacent comments, strings, nested templates, uncertain contexts, input limits, stale batches, empty edits, BOM and mixed terminators.
- Protocol checks include live input before EOF, split UTF-8, version negotiation, initialization, ping, tool discovery and calls, invalid frames, oversized input, argument validation, recovery, language selection and help.
- Browser checks include English startup under a Chinese locale, preferences across pages and unavailable storage, keyboard actions, reversal and undo, sample, busy feedback, error recovery, unsupported and empty inputs, replacement confirmation, and a downloaded copy compared with expected UTF-8 content. No external HTTP requests were observed.
- Desktop widths were 960, 1280 and 1440 CSS pixels, plus 125% and 200% CSS zoom cases. These are layout checks, not OS scaling tests. axe-core 4.10.3 reported no violations in nine audited states on each channel, including the English sample, changes, Chinese review, guide, paste, confirmation, file error, empty and read-only views. Automated checks cover a subset of accessibility requirements.

For manual review, open the sample, remove line 2 and keep line 5. In Changes verify that only the first is crossed out. Undo and revisit any decision, then compare a downloaded copy with the source. Also try a project-specific license header and directives before using the tool on new conventions.
