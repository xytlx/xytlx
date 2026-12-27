# LXPromptFurl 0.1.0 test record

Local desktop checks on 2026-12-27. All prompts, practice fields and pages were synthetic. Tests were run with Node.js 24.22.3, Playwright 1.62.1 and clean persistent profiles in headless desktop browsers. Browser contexts were offline. The extension test fulfills only its synthetic HTTPS fixtures and checks for unexpected requests.

| Operating system | Desktop browser | Direct file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 23H2 (22631) | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 23H2 (22631) | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome / Edge | Untested | Untested |

## Checks

- Seven Node checks cover Unicode offsets, blank sections, whitespace, repeated lines, bounded diff fallback, conflicts, locale parity, icon sizes and the permission list.
- Open the standalone file under a Chinese browser locale. Check English first run, explicit selection, language persistence, invalid preferences, storage denial, selection, folding, keyboard editing, help, map navigation, raw text download, copy control, invalid UTF-8, reloading, cancellation, practice fill, conflict and restore. File tests include a 76,650-character draft with 150 sections and the plain-text fallback above 10,000 lines. A synthetic paste input event exercises the comparison baseline without reading the clipboard.
- Viewports cover desktop widths 960, 1280 and 1440 and reduced effective widths. Browser tab zoom is set to 125% and 200% and reset in the temporary profile. Tests verify layout width and draft retention.
- Load the real unpacked extension with CDP, wait for the worker's toolbar listener and use Extensions.triggerAction on the selected tab. Verify the value on the original page after confirmation, verify one input and no submits, and verify a second tab and sibling field remain unchanged. Exercise undo, cancellation, changed or replaced fields, renamed destination, document reload, re-selection, length limit recovery, disabled/hidden/read-only controls, frames, single-line and password fields, restricted pages and tab zoom.
- With axe-core enabled, no automated violations were reported on the tested first screen, help, Chinese sections, extension confirmation, filled state and restricted page. A keyboard focus problem on the confirmation previews was corrected and retested. Automated checks do not establish WCAG conformance or replace user research. No physical screen reader, production site, actual private prompt or native desktop chat client was used.

## Repeat

In the source root, run the following commands. Replace the two path arguments with the actual absolute paths. Both test runners accept chrome or msedge. Use a recent browser with the CDP Extensions domain. The browser tests require a resolvable Playwright package. No runtime packages are needed for the product itself.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXPromptFurl.html>" chrome
node tests/browser.cjs "<absolute path to LXPromptFurl.html>" msedge
node tests/extension.cjs "<absolute unpacked extension directory>" chrome
node tests/extension.cjs "<absolute unpacked extension directory>" msedge
```

The file test uses the included local extension as a zoom controller in a separate tab. The extension test targets the supplied extension folder. Use only trusted test copies. Optional AXE_PATH points to a local axe.min.js for live accessibility checks. FURL_SHOTS selects an existing output folder for screenshots. FURL_PROFILES selects a parent directory for new profiles. Otherwise they are created in the temporary directory. The tests leave the isolated profiles in place and never open an existing personal profile.

For a manual check, focus a plain web text area, open the extension and revise two lines. Cancel the first confirmation. Confirm that the original field is intact. Fill and inspect it again, then restore the previous text. Repeat after changing the original field before confirmation. The extension should refuse the stale update and keep the draft available for copying.
