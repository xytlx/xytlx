# Rebuild and verify 0.1.0

Use Node.js 24 from the source root. The build and core tests use only Node.js built-ins. The build replaces the HTML in the working directory. Use a separate extracted source copy for a byte comparison.

```sh
node build.cjs
node --test tests/core.cjs
```

For the browser checks, make Playwright and axe-core available through local Node module resolution or NODE_PATH. Install the desktop browsers separately if needed. The test reads the local axe-core/axe.min.js asset. It uses isolated headless browser contexts with offline mode enabled. Pass an absolute path to the HTML you want to check.

```sh
node tests/browser.cjs "<absolute path to LXMailKnotter.html>" msedge
node tests/browser.cjs "<absolute path to LXMailKnotter.html>" chrome
```

With an existing local toolchain, this PowerShell example targets the HTML at the source root.

```powershell
$html = (Resolve-Path ./LXMailKnotter.html).Path
node tests/browser.cjs $html msedge
node tests/browser.cjs $html chrome
```

To save interface captures, set LX_SCREENSHOTS to a separate empty directory before running one browser check. The default run writes no screenshots.

## Observed desktop results

| Operating system | Browser | Offline checks |
| --- | --- | --- |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Passed |
| Windows 11, build 22631 | Chrome 158.0.8127.108 | Passed |
| macOS | Desktop browsers | Untested |

The local checks used Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. The 11 core tests include MIME decoding, offset and calendar validation, missing fields, duplicates, reply grouping, separator boundaries and export escaping.

Both browser runs used synthetic data and a Simplified Chinese browser locale. They exercised English startup, language persistence and fallback, unavailable storage, search, keyboard navigation, sample replacement, selection, drag and file input, field edits, date changes and undo. They compared both downloads with the preview and checked that email body markers stayed out of the results. Neither run detected an HTTP or HTTPS request or uncaught page error.

The main workflow ran at 1440 × 1000, 1280 × 1020, 960 × 720 and 720 × 500 CSS pixels. The smallest viewport represents the layout space of a 1440 × 1000 desktop at 200% zoom. It does not test OS magnification. Extra checks cover 500 files, over-capacity recovery, long names and subjects, malformed input, empty selection and absent subjects.

The automated accessibility checks reported no violations across the English and Chinese first screens, help, empty list, invalid import, edited list, header detail, bulk date dialog, Chinese edited list and preview. These checks do not establish full conformance or screen reader usability.

## Hands-on checks

1. Open the standalone file locally. Use Tab, Enter and Space to switch the interface and toggle rows. Press Escape to cancel a clear operation.
2. Try a non-EML file. Confirm that the current tasks remain. Import two messages with the same Message-ID and a reply that references it. Expect three visible rows with the duplicate unchecked.
3. Change a task name, set a date for the selection and undo. Switch languages and compare the task text and dates. The original subject remains visible in the source details.
4. Preview and save each format. Compare the selected rows against the downloads. Reopen the HTML. The language choice should persist when supported, while the task list returns to the examples.
