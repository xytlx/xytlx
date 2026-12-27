# Verification notes for 0.1.0

On Windows 11 Pro with Node.js 24.22.3 the following checks passed with synthetic transcripts. There is no install step for the application.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The 19 core cases cover valid and incomplete captures, typed IDs, ordering, duplicates, bidirectional pings, stdout vs stderr, version negotiation, capabilities, the first tools/list, subsequent operation errors, input bounds and report minimization. The 8 adapter cases start Node processes to check initialization, listing, calls, Unicode across chunks, recovery, CLI input, help and preferences. Test preferences use an isolated temporary copy.

For browser testing only, supply Playwright via Node module resolution, a locally installed browser and optionally the path to an axe-core browser bundle in AXE_PATH. In the source root, replace the placeholder with the actual absolute path of the offline page. The tests use fresh offline contexts. To capture screenshots, set CHIVE_SHOTS to a writable test directory.

```sh
node tests/browser.cjs "/absolute/path/LXSignalChive.html" chrome
node tests/browser.cjs "/absolute/path/LXSignalChive.html" msedge
```

| Desktop OS | Browser | Observed |
| --- | --- | --- |
| Windows 11 Pro | Chrome 158.0.8127.108 | Passed offline with zero HTTP requests |
| Windows 11 Pro | Edge 159.0.4402.78 | Passed offline with zero HTTP requests |
| macOS | Desktop browsers | Not tested |

The runs covered 960, 1280 and 1440 pixel viewports with 100%, 125% and 200% CSS zoom. The tests exercised English startup under a Chinese locale, switching with user text and step selection, reload, invalid or inaccessible preferences, keyboard activation, replay, edits, clear confirmation, file input, overflow refusal, safe DOM output, a JSON download and error recovery. Three views in each browser had no automated axe violations. The preview shows the actual English sample.

These checks do not certify accessibility. There was no hardware screen reader, native browser zoom, separate Node 20 runtime, production assistant configuration, network session or remote host in this test matrix.
