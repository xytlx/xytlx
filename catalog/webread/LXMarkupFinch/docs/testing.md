# Verification for 0.1.0

The Windows desktop checks used isolated, headless browser profiles and synthetic data only. The browser contexts were offline. An in-memory test route fulfilled the sample document. No extension was installed in a daily profile.

| Platform | Browser or runtime | Run |
| --- | --- | --- |
| Windows | Node.js 24.22.3 | Five core test groups passed |
| Windows | Chrome 158.0.8127.108 | Local HTML and unpacked MV3 toolbar action passed |
| Windows | Edge 159.0.4402.78 | Local HTML and unpacked MV3 toolbar action passed |
| macOS | Chrome, Edge, Safari | Not tested |

## Repeat

Use Node.js 22+ with access to Playwright (tested with 1.62.1) and desktop Chrome or Edge. The unpacked extension tests need browsers with the CDP Extensions domain. Keep a test copy of the packaged HTML and an extracted extension directory available. Replace the example paths with their absolute locations.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXMarkupFinch.html" chrome
node tests/browser.cjs "/absolute/path/LXMarkupFinch.html" msedge
node tests/extension.cjs "/absolute/path/extension" chrome
node tests/extension.cjs "/absolute/path/extension" msedge
```

Set AXE_PATH to an existing local axe-core script for the optional accessibility pass. The English and Chinese offline workspaces returned no violations with axe-core 4.10.3 in the tested states. Automated results do not establish full accessibility. No screen reader or human usability study was performed.

## What the checks exercise

- **Core** covers blank and literal text, CRLF, indented fences, longer internal backtick runs, line prefixes, tags, selection order, limits and incomplete fences.
- **Local HTML** covers English first launch under a Chinese locale, bilingual switching, retained selection, reload, invalid and blocked storage, keyboard selection, sample source, paste errors and retry, a non-executing markup string, a UTF-8 file, binary rejection, language filters, the setup dialog, clearing and byte comparison of both downloads. Clipboard success and denial use in-memory doubles to leave the system clipboard alone. The denied path checks manual selection. Layout checks use widths of 960, 1280 and 1440 CSS pixels and CSS zoom factors 1, 1.25 and 2. They do not measure operating-system scaling.
- **Extension** loads the actual unpacked folder and invokes its toolbar action via CDP. It tests multiple tabs, ordinary black and colored text, nested pre/code, language metadata, explicit line gutters, hidden elements, form fields, editable areas, frames, blank lines, block rows and line breaks. It selects nonadjacent blocks, checks download bytes, jumps down and up, rejects a changed source, reloads without restoring code and exercises empty and restricted pages.
- All visible examples are synthetic. The tests do not cover arbitrary sites, browser policies, every possible CSS trick or every Markdown variant.
