# Testing LXStashMural 0.1.0

Checks on 2026-12-27 used Windows 11 23H2, Node.js 24.22.3, Playwright 1.62.1 and separately supplied axe-core 4.10.3. All tab and archive content was synthetic.

| Environment | Offline editor | Unpacked MV3 |
| --- | --- | --- |
| Windows, Google Chrome 158.0.8127.108 | Passed | Passed |
| Windows, Microsoft Edge 159.0.4402.78 | Passed | Passed |
| macOS | Untested | Untested |

## Reproduce

Use Node.js 20+ from the extracted source folder. Core checks and the build use built-ins only.

```sh
node --test tests/core.cjs
node build.cjs
```

For desktop checks, make Playwright available to Node and use installed browser channels. Supply an absolute path to the single HTML and the **extracted folder** containing manifest.json. Replace the paths below.

```sh
node tests/browser.cjs "/path/to/LXStashMural.html" chrome
node tests/browser.cjs "/path/to/LXStashMural.html" msedge
node tests/extension.cjs "/path/to/extension" chrome
node tests/extension.cjs "/path/to/extension" msedge
```

Optional environment variables are LX_AXE for a trusted local axe.min.js path and LX_CAPTURE for an existing private output directory. Chrome's extension test writes transfer.json there. To compare the same archive in Edge, unset LX_CAPTURE and point LX_TRANSFER to that synthetic file. Only use the generated fixture. LX_TEST_DIR selects an existing parent directory for fresh, unique test profiles. The default is the OS temporary directory. The extension tests leave their profiles for inspection. They never use a personal profile.

## Coverage and interpretation

- Seven core tests cover strict v1 structure and duplicate fields, credentials and invalid schemes, size limits, exact boundary, query and fragment handling, stable duplicate removal, window filtering, sorting, and injected tab creation and group update failures. Failure injection is a unit check.
- The editor opened over file URLs with HTTP traffic disabled and no outbound requests. The suite checks both languages in a Chinese locale, preference persistence on reload, invalid preference, denied storage, loading and editing sample archives, group metadata, reordering, invalid input, preserving edits, keyboard actions, clear/cancel, undo, merge, duplicate removal and downloaded content. Tested desktop widths were 960, 1280 and 1440 CSS pixels. CSS zoom at 125% and 200% plus equivalent reduced layout widths cover scaling and long text. These do not measure OS display scaling.
- The extension test loads unpacked files by CDP in headless desktop Chrome and Edge. It verifies registration and invokes the toolbar click handler in the extension worker, then clicks the actual workbench controls. Browser tab and group APIs are real. Synthetic .test hosts are mapped to an ephemeral loopback fixture with other DNS lookups blocked, plus route interception. No personal pages are used.
- A restricted blank tab alone yields an empty result. Of three eligible groups, two are checked. One group stays collapsed. A query is removed, the exported file is read back, an internal-URL archive is rejected, and cancelling the restore creates no window. Confirmation yields one additional window with five requested pages and a blank landing tab. The suite checks URL order, group names, colors, collapse states, loaded fixture titles and the original window's tab IDs, URLs and group assignments. Browser reports count created tabs independently of network success.
- Automated axe checks cover the editor and the extension result without suppressing rules. They do not establish full accessibility conformance. No physical second machine, browser store distribution, enterprise policy, external website loading, assistive technology or macOS device was tested.
