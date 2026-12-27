# LXPlanOrrery 0.1.0 verification

Windows 11 desktop, Node.js 24.22.3 and Playwright 1.62.1 were used on 2026-12-27. Runtime code targets Node 20 and later. Node 20 itself, macOS hardware, Safari, screen readers and specific third-party assistant apps were not tested.

| Environment | Checks | Result |
| --- | --- | --- |
| Node on Windows | Six core tests for sparse numbering, case and Unicode, dates, branches, templates, data limits, device names, traversal, reservation import, undo and project isolation | Pass |
| Node on Windows | Four process tests for help, lifecycle, discovery, tool calls, malformed and oversize lines, UTF-8 framing, language and recovery | Pass |
| Edge 159.0.4402.78 on Windows | Headless desktop file URL, offline context, synthetic files, downloads, data recovery, keyboard, languages and desktop layout checks | Pass |
| Chrome 158.0.8127.108 on Windows | Same isolated desktop workflow | Pass |

Run from the source root with Node available. Only browser checks require Playwright on the module path and the chosen installed browser.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXPlanOrrery.html" msedge
node tests/browser.cjs "LXPlanOrrery.html" chrome
```

The first browser argument may be an absolute path to a standalone copy. Set ADAPTER_DIR to the extracted adapter directory to run the protocol tests against that copy. For optional accessibility checks set AXE_FILE to a trusted local axe-core script. The local checks ran all default rules on the English preview, English reserved state and Chinese preview. No violations were returned there. Automated checks do not establish WCAG conformance.

Each browser used fresh contexts at desktop widths 960, 1280 and 1440. The 100%, 125% and 200% checks used equivalent CSS viewport sizes and device scale factors. They exercise reflow and controls without changing browser or operating system settings. Both languages were exercised at each size. The main flow included a Chinese browser locale with English first use, toggling, remembered preference, invalid preference, unavailable storage, Enter and Escape, import failure, cancellation, protected replacement, project switching, Markdown edits and ZIP downloads. Tests used local files with network access disabled.

## Manual cross-check

1. Open the sample with 041 and 043 occupied. Starting at 042 gives 042, 044 and 045. Reserve and download.
2. Unpack the ZIP. Check three Markdown names and their headings against the JSON reservations. Reopen the index and enter a title. The next number is 046.
3. Use a new project with Chinese titles and an imported UTF-8 file. Compare its downloaded body to the source including line endings. Check that undo leaves the original file intact.
4. Replay the README messages against the adapter. A new process with the returned index must continue after 44. No browser state or filesystem access is required.
