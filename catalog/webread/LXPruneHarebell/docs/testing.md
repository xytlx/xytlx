# Testing LXPruneHarebell 0.1.0

The following checks ran on 2026-12-29 with Node.js 24.22.3 and Playwright 1.62.1 in temporary profiles. Both installed desktop browsers ran headless, offline, with a Simplified Chinese browser locale. The live-page fixture was served by a local Playwright route, with no external web server.

| Operating system | Browser | Local HTML | Unpacked extension |
| --- | --- | --- | --- |
| Windows 11 (10.0.22631) | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 (10.0.22631) | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome / Edge | Not tested | Not tested |

- Five Node tests checked section splitting, input bounds, out-of-order restoration, MV3 permissions and shipped icons, and the self-contained HTML. The bilingual dictionary passed a separate 72-key parity check.
- HTML checks covered first launch in English, language switching with an open draft, persistence, invalid and blocked storage, blank input, malformed UTF-8, oversized input, file names with spaces and Chinese characters, markup with scripts and remote resources, cancel, undo, empty selection, reset, zoom, action search and keyboard return. The viewport was 1440 × 900 with a narrower 900 × 620 check under a dark OS preference. The print workspace uses a light sheet.
- Extension checks used the real toolbar action and temporary grant. They covered link selection without navigation, parent selection, nested hides, original node identity and style priority, concurrent style changes, keyboard selection, individual and full restoration, moving the panel, language storage only, invalid and unavailable preferences, tab isolation and restricted-page feedback.
- The four browser runs checked print media and generated PDFs. Separate text extraction verified that expected content survived and hidden content and controls were absent. The Print buttons also fired the browser's native beforeprint event. No physical printer, system dialog choices, screen reader or third-party live site was tested. These checks do not certify accessibility or compatibility with every website.

## Repeat from source

Use Node 22 or later. Building and core tests need only built-in modules. For browser tests make Playwright available to Node and install the desktop browser channels separately. Run from the source root. The scripts accept absolute paths as well as the relative examples below. For the release package point the first argument at the delivered HTML or extracted extension folder.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXPruneHarebell.html" chrome
node tests/browser.cjs "LXPruneHarebell.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

Extension checks use Chromium's extension debugging protocol in an isolated profile only. Do not enable these debugging flags in your everyday browser. An optional LX_PDF environment variable names a test PDF output file. Use a different path for each run. The script opens no public site and the fixture contains no real user information.

## Manual check

1. Open the standalone file. Hide the illustrated block, switch language and restore the illustration. Use Alt + / to locate Import. Try an empty import, then try three paragraphs separated by blank lines. Hide the middle paragraph. Check the print preview and cancel. The first and last paragraphs should remain, with no controls on paper.
2. Load the unpacked extension in a separate browser profile. Visit a regular web page you are allowed to print. Select a link and then its enclosing section. Confirm the outline before hiding. Try a second section and restore the first one. Preview, inspect the browser's print layout and cancel. Press Esc to restore the page. Refresh if a dynamic site has replaced the original nodes.
