# Validation for 0.1.0

Local desktop checks on 2026-12-26 used Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. All test material was synthetic. Browser profiles were temporary and separate from ordinary browsing. Requests to the example journal were intercepted offline.

| OS | Browser | Standalone file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

## Repeat

From the extracted source directory run the following commands. Replace the quoted paths with absolute paths to the standalone file and to the folder containing the extracted manifest. Node.js 20 or later suffices for the first two commands. Browser checks use the separately available Playwright package, installed Chrome and Edge with CDP extension testing support. Set AXE_PATH to a local axe-core script to include the optional audits.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<path to LXQuoteSextant.html>" chrome
node tests/browser.cjs "<path to LXQuoteSextant.html>" msedge
node tests/extension.cjs "<unpacked extension folder>" chrome
node tests/extension.cjs "<unpacked extension folder>" msedge
```

## Evidence and scope

- Five core cases exercise URL filtering, UTF-8 percent encoding including minus signs and commas, multiline endpoints, Unicode and whitespace, repeated matches, valid backups, deduplication and invalid imports.
- The offline file was opened with a Chinese browser locale. English startup, switching both ways, unsaved text, remembered language, invalid preferences, inaccessible storage, keyboard use, pointer selection, invalid address and range recovery, duplicate warning, link preview, manual copy fallback, editing, deletion, JSON export and reimport passed. Clipboard writes were denied in the fallback test to avoid changing the system clipboard.
- Desktop layout checks used widths of 960, 1280 and 1440 at 100%, 125% and 200% equivalent zoom via CSS viewport and device scale emulation. The English and Chinese offline workspaces returned zero violations in axe-core 4.10.3. These checks do not establish full accessibility conformance. No screen reader or human user study was run.
- The extension harness used CDP to load the unpacked folder and trigger the actual toolbar action. It checked duplicate detection on visible text across inline markup, a note on each of two passages on one page, language persistence, empty selection, editable and form exclusions, restricted pages, a second untouched tab, marker removal and unchanged page markup. A synthetic file was supplied to the popup import control for invalid and ambiguous cases.
- A separate user click in the test followed the generated link to an intercepted document, where native browser behavior scrolled an initially offscreen passage into view. This tests one controlled example. Browser settings, text boundaries, page changes, query-dependent routes and layout can all affect other links.
- The extension and standalone file need no runtime packages. The program does not update itself or contact sites. Tests do not use live user content, commercial sites or store installation.
