# Local test record · 0.1.0

Test date 2026-12-29. Windows 11 (10.0.22631), Node.js 24.22.3. The service targets Node 22+, with no separate Node 22 run. No macOS hardware, screen reader, remote clients, live endpoints or public downloads were tested.

| Environment | Evidence |
| --- | --- |
| Node.js, built-in test runner | 10 core tests for ordering, bounds, zero carets, prereleases, build ties, priority, deprecation, omissions, identity changes, schema handling, duplicate keys, nesting, 500 rows and invalid inputs |
| Node.js, real stdio process | 6 adapter tests for negotiation, discovery, ping, both operations, English and Chinese messages, invalid names and payloads, conflict blocking, frame limits, blank CRLF lines and recovery |
| Windows desktop Chrome 159.0.8154.113 | Offline file launch, complete browser scenario below |
| Windows desktop Edge 159.0.4402.78 | Offline file launch, same complete scenario |

The browser suite uses an isolated context with Chinese locale and Playwright 1.62.1. The initial page uses English. The suite checks switching, reload, invalid and blocked storage, focus via Alt+/, keyboard return, editable drafts, target-only resolution, filters, upgrade changes, conflict repair, literal markup and CRLF preservation, empty registries, long names, rejected imports, actual downloaded JSON and no page HTTP requests. The main viewport is 1440 × 1024. A 1024 × 768 window uses 125% CSS zoom to check overflow. This is an automated desktop walkthrough. Native browser zoom and real-user usability were not measured.

Optional axe-core 4.10.3 checks returned no violations for the chosen WCAG 2.0/2.1 A/AA rule tags on the sample, Chinese map, Chinese conflict and English conflict views in both browsers. Automated checks do not establish full conformance.

## Repeat

From the source directory, run the following commands. Browser tests need an existing Playwright installation visible to Node, both desktop browsers and a writable temporary folder. Replace the example path with the actual absolute HTML path. Set `AXE_PATH` to an existing axe-core JavaScript file to enable the optional scan. Leave it unset for a standard functional run.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/LXVersionBorage.html" chrome
node tests/browser.cjs "/absolute/path/LXVersionBorage.html" msedge
```

For an independent adapter ZIP check, extract it and set `LXVB_ADAPTER` to the directory containing the extracted `main.cjs` before running the adapter tests. Compare the built HTML byte for byte with the distributed file. The build uses only Node built-ins.

For a manual check, disconnect the browser from the network, double-click the HTML and open **Upgrade diff**. The sample has two changed names, one addition and one removal. Export the target list and check that five tool names are unique. In **Edit JSON**, duplicate the registration of an active winner. Check the conflict row numbers and disabled list download. Increase one tied priority and verify that saving is possible again. Switch languages, confirm the release fields remain unchanged, save the draft and reopen it in a fresh session.
