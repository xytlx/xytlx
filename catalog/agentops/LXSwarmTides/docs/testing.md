# Verification · 0.1.0

Recorded on Windows, 2026-12-26. All jobs, labels and inputs were synthetic. Tests used isolated processes, offline browser contexts and local files. No MCP application settings were changed.

| Host | Test and observed outcome |
| --- | --- |
| Windows · Node.js 24.22.3 | Seven core tests passed, including graph rejection, immutable state, expiry at the deadline, retry exhaustion, independent branches, predictions, a 64-task DAG and limits 1–8. |
| Windows · Node.js 24.22.3 | Five adapter tests passed through real processes. Negotiation, discovery, malformed and oversized input recovery, pipelined claims, single active lease per worker, receipt replay, terminal replacement and 1-second wall-clock expiry. |
| Windows · Edge 159.0.4402.78 | Offline local file, playback, concurrency, failure, language and storage fallback, editor validation, import and export passed. |
| Windows · Chrome 158.0.8127.108 | Same workflow passed, including submission of a downloaded definition through a fresh stdio connection. |
| macOS | No physical Mac or desktop browser on macOS was tested. |

The Playwright 1.62.1 script starts with a Chinese browser locale and no preferences. It checks English startup, a keyboard step, dialog dismissal, Chinese switching and persistence, switching back, invalid preferences and blocked storage. Layout probes use widths of 960, 1280 and 1440 CSS pixels and CSS zoom of 125% and 200%. These probes check scrolling and control reachability. They do not represent OS display scaling or native browser zoom commands.

An optional local axe-core 4.10.3 audit covers the English queue, comparison dialog, Chinese retry state, editor and guide. No violations were reported on those views in Edge or Chrome. Automation cannot establish full accessibility conformance. Screen readers, external MCP clients, Node 20 itself and long-running workloads were not tested.

## Reproduce

Run from the extracted source folder with Node.js 20+.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXSwarmTides.html" msedge
node tests/browser.cjs "LXSwarmTides.html" chrome
```

The build and Node suites use built-ins only. To test the independent adapter archive, point ADAPTER_DIR at its extracted directory. The browser script accepts the absolute path to a standalone release HTML as its first argument. It needs an installed desktop browser and Playwright resolvable by Node. To include automated accessibility checks, set AXE_PATH to a trusted local axe-core script. Neither test dependency ships with the application.

For a quick manual check, compare the example at limits 1, 2 and 3. Expect 02:14, 01:13 and 00:57. At limit 3 select a running task and simulate failure twice before it completes. Only dependents should block. Reset, introduce a self-dependency in the editor, confirm rejection and correct it. Export the definition and submit it according to the [adapter guide](../adapter/README.md).
