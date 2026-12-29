# Testing LXTopoHazelwing 0.1.0

## Local evidence

The standalone page was opened directly as a local file in isolated, offline desktop sessions on Windows 11 (10.0.22631), using Playwright 1.62.1 with installed Chrome 158.0.8127.108, Chrome 159.0.8154.113 and Edge 159.0.4402.78. The test locale was zh-CN. No HTTP or HTTPS page request or page error was observed. The English preview uses a fictional sample at 1440 × 900 in Chrome 158. Chrome 159 and Edge ran the expanded desktop checks. No macOS machine or assistive technology was tested.

Node.js 24.22.3 ran the shared engine and real stdio child-process tests. The supported adapter target is Node.js 22 or newer. No separate run on Node.js 22 was made. A host-specific MCP settings screen is outside the test scope.

## Repeat

Use Node.js 22+ in the extracted source folder. For the browser scripts only, make Playwright available to Node and use installed desktop Chrome and Edge. The tests use temporary profiles. Give them a writable temporary directory.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXTopoHazelwing.html>" chrome
node tests/browser.cjs "<absolute path to LXTopoHazelwing.html>" msedge
```

Set `HAZELWING_ADAPTER` to the extracted adapter directory to run the same stdio tests against the standalone ZIP. The default path is the source's adapter folder. The tests require no running web server, logged-in account or real device information.

- The core checks deterministic SVG, exact port keys, unresolved and repeated references, parallel and crossing labels, same-device and cross-zone routing, invalid structures, bounds, Unicode and XML escaping.
- The adapter checks initialization, notifications, listing, custom calls, Chinese warnings, malformed JSON, unknown tools, invalid parameters, message limits and subsequent recovery.
- The desktop script covers English first use, language memory, invalid and inaccessible storage, editing with a language switch, keyboard operation, action search, zoom, new diagrams, device and link edits, reordering, delete confirmation, undo, redo, warnings, downloads, SVG parsing, invalid files and JSON round trips. It also checks visible button names and horizontal overflow at smaller desktop sizes.

## Manual checks

Open the standalone file. Try the example in the README. Assign two links to the same declared port, then change one destination to a nonexistent port. The checks should name both problems. The unknown connection should stay in JSON and disappear from the SVG. Select the affected link from the checks, correct it, and confirm the line returns. Export JSON and open it after a reload. Check the labels and port names against the original.

Use Alt+/ to find Add device, press Enter to focus it and Enter again to open the form. Type a name, switch languages in the form and check that the name is intact. Cancel to discard. Try a duplicate ID and confirm that the form remains available for correction.

Very dense layouts may still have line crossings. These checks cover representative interactions and generated files, not every layout or a formal accessibility conformance audit.
