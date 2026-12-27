# Local validation for 0.1.0

Windows 11 (10.0.22631), Node.js 24.22.3 and Playwright 1.62.1.
The following desktop channels were run headlessly with clean temporary
profiles, a Chinese browser locale and offline request handling.

| Browser | File reader | Unpacked MV3 action |
| --- | --- | --- |
| Chrome 158.0.8127.108 | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed |

No physical macOS, mobile, screen reader, enterprise policy or third-party
site testing was performed. These results refer to synthetic fixtures and
local browser channels. Clipboard contents were left alone. Downloaded files
were compared with the preview. There is no background worker to restore.

## Repeat from the source directory

For the first two commands use Node.js 20 or newer. For the remaining
commands make Playwright available to Node and install the named browser
channels separately. Use a current version that supports the CDP Extensions
domain. Pass the absolute path of the standalone HTML file and the directory
containing the extracted manifest in place of the example arguments.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/path/to/LXHeadingDunlin.html" chrome
node tests/browser.cjs "/path/to/LXHeadingDunlin.html" msedge
node tests/extension.cjs "/path/to/unpacked-extension" chrome
node tests/extension.cjs "/path/to/unpacked-extension" msedge
```

Set `AXE_FILE` to a separately supplied local axe-core script for the
additional accessibility checks. Set `LX_CAPTURE` to an existing empty
output directory to save the reader and action screenshots. Tests create
fresh profiles under the current temporary directory and leave them there.
Browser debugging flags apply to those isolated launches only.

- Core checks cover fences, ordered hierarchy, skipped levels, duplicates,
  literal search, folding, size limits, Markdown escaping, URL eligibility,
  icon dimensions, manifest scope and standalone assembly.
- Reader checks use a file URL, sample navigation, bad input and correction,
  literal markup, a file import, keyboard steps, a real text download,
  cancellation and sample reset. They exercise both languages, reloading,
  invalid preference and denied local storage. Desktop widths 960, 1280
  and 1440 at 100%, 125% and 200% use equivalent CSS viewport sizes and
  device scale factors through CDP. Browser toolbar zoom was not changed.
  Optional axe checks covered the initial reader, Chinese export, guide and
  input error states. A clean automated scan is not a WCAG certification.
- MV3 checks load the original manifest with `Extensions.loadUnpacked` and
  invoke the browser action via `Extensions.triggerAction`. HTTPS fixtures
  are fulfilled in memory. A second tab is left untouched. Coverage includes
  a restricted browser page, scroll position, skipped and repeated levels,
  ARIA headings, hidden content, an inline code label, an accordion button,
  a removed target, duplicate anchors, a real Markdown download, docking,
  minimize, toggle, full document cleanup, manual rescan, empty list and the
  500-heading cap. An extension-origin test sets an invalid preference and
  simulates a storage error in a separate popup to test fallback. No permission
  is added or granted by the test.

For a manual check, copy the sample outline into a local editor. Compare
the indentation with the full tree, then try a document with two identical
headings and verify they lead to different positions. On HTTP pages where
the clipboard API is unavailable, use the selected preview and system copy.
