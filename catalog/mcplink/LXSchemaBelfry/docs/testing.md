# Local test record · 0.1.0

On 2026-12-27 the local checks ran on Windows 11 Pro 10.0.22631, Node.js 24.22.3 and Playwright 1.62.1. No user profile, live schema service or personal files were used.

| Environment | Evidence |
| --- | --- |
| Node.js, Windows | 15 resolver tests and two spawned-process MCP tests passed |
| Microsoft Edge 159.0.4402.78, Windows | Offline file URL, desktop interaction suite and axe scans passed |
| Google Chrome 158.0.8127.108, Windows | Offline file URL, desktop interaction suite and axe scans passed |
| macOS, Safari, Node.js 20 | Not run |

Run in the source root with Node 20 or later. The first three commands have no npm dependencies.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXSchemaBelfry.html" msedge
node tests/browser.cjs "/absolute/path/to/LXSchemaBelfry.html" chrome
```

Replace the file argument with the actual absolute path. The final two commands require a resolvable Playwright module and the corresponding installed desktop browsers. Set AXE_PATH to a separately provided axe.min.js to include automated checks. Set ADAPTER_DIR to test a separate extracted adapter directory. Tests do not install or configure a client.

- Resolver cases include percent decoding, escaped property and array tokens, false schemas, scoped resources, duplicate IDs and anchors, same-file and cross-file recursion, a 900-link cycle, version declarations, custom dialects, dynamic references, path rejection, malformed inputs, limits and target isolation.
- The adapter suite uses child processes, split writes, multiple CRLF frames, version negotiation, initialization, ping, discovery, trace, error responses, oversized-line recovery and bilingual help.
- Browser checks use isolated headless desktop sessions, synthetic data and blocked networking. They exercise a fresh Chinese locale with English UI, invalid and unavailable storage, selection and filter retention, reload, keyboard activation, navigation, anchor suggestions, file import, paste errors, dismissal, clearing, export content and long names. The suite checks 960, 1280 and 1440 CSS pixel widths with CSS zoom at 100%, 125% and 200%, plus reduced logical desktop widths for reflow. This simulates zoom without changing browser preferences. English and Chinese sample states were scanned with axe. Automated checks do not certify accessibility.
- To reproduce the visible example, open the HTML, follow Destination, select district and inspect the missing District anchor. Click Region to examine an available anchor. Return to the first document and select next to see an intentional recursive reference.

No external AI client or live model was required for the stdio tests. The synthetic examples cover static tracing only.
