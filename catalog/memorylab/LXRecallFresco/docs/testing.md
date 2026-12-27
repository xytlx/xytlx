# Local verification of 0.1.0

2026-12-27, Windows 11 desktop, Node.js 24.22.3. The runtime target is Node 20+. The minimum version and macOS were not run. No external assistant account or installed client was used.

| Platform | Browser | Checks observed |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Offline file workflow, export to MCP, layout, language and axe passed |
| Windows 11 | Chrome 158.0.8127.108 | Same workflow and checks passed |
| macOS | None | Unverified |

From the source root run

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXRecallFresco.html" msedge
node tests/browser.cjs "LXRecallFresco.html" chrome
~~~

Node-only tests use built-in modules. Browser tests require separately available Playwright (tested with 1.62.1) and the named installed desktop browser. An absolute path to the distribution HTML may replace the quoted filename. Set ADAPTER_DIR to the extracted adapter folder to check that copy. Set AXE_PATH to a trusted local axe.min.js to repeat the optional automated accessibility checks (tested with axe-core 4.10.3). The test tools are not shipped in the application.

- The three core tests cover text and conversation parsing, repeated and overlapping passages, Unicode, context, byte counts, private archive validation and rejection of stale positions.
- Four adapter tests start actual child processes. They check initialization, notification silence, tool discovery, malformed and oversized frames, recovery, inline data, startup file binding, path rejection, exact quote retrieval and bilingual help.
- The browser tests use isolated headless sessions, local file URLs and synthetic records. They exercise both languages, invalid and blocked storage, reloads, sample, import, mouse selection, keyboard selection, overlapping passages, edit, delete, replacement protection, selective recall, changed data rejection, both downloads and the actual private export read by a separate server.
- Layout checks use 960, 1280 and 1440 CSS pixel desktop widths with page CSS zoom at 100%, 125% and 200%. This does not measure operating system scaling. The preview is a 1440 × 900 capture. Automated axe scans cover the index, excerpts, Chinese view, empty and editing states and dialogs. Screen reader operation and a full WCAG audit remain unverified. The test does not overwrite the system clipboard.
