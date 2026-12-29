# Verification for 0.1.0

Local checks on 2026-12-29 used Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. The runtime target is Node.js 22+. Node 22 itself was not tested.

| Operating system | Browser or runtime | Observed result |
| --- | --- | --- |
| Windows 11 | Google Chrome 159.0.8154.113, headless | Offline file, desktop interaction and downloads passed |
| Windows 11 | Microsoft Edge 159.0.4402.78, headless | Offline file, desktop interaction and downloads passed |
| Windows 11 | Node.js 24.22.3 | 11 engine cases and 2 subprocess protocol cases passed |
| macOS | Desktop browsers | Not tested |

Browser checks used separate temporary profiles with a Chinese browser locale. They covered English on first load, switching in both directions, reloading, invalid and blocked storage, preserving an edit and a filter, keyboard search and return focus, accessible names, sample versus supplied content, inert markup, oversized input recovery, empty sides, invalid syntax fallback, selecting a move, scrolling to line 65 and reading actual JSON downloads. The tests check connector boundaries, horizontal page overflow at 1480 × 920 and 1024 × 720, and a 125% CSS zoom check. They do not constitute a screen reader or full accessibility audit.

The engine cases cover token boundaries, paired UTF-16 slices, escaped strings, comments, group changes, unique moves, edited siblings, duplicate blocks, JSON separators, pure formatting, depth and work limits. The stdio cases spawn the server, send initialize, notifications, ping, tools/list and tools/call and verify both languages, unknown methods, malformed or oversized messages, bad parameters and subsequent recovery. No third-party client is required.

## Repeat from source

Use Node.js with the built-in test runner. The last two commands need Playwright resolvable by Node and locally installed Chrome and Edge. Use an absolute path to the generated HTML as the first argument.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "<absolute-folder>/LXDeltaStarling.html" chrome
node tests/browser.cjs "<absolute-folder>/LXDeltaStarling.html" msedge
```

To test a separate adapter extraction, set the environment variable LX_TEST_ADAPTER to its directory while running the adapter tests. Set LX_SCREEN_DIR to an existing temporary directory to save screenshots of the synthetic fixtures during browser tests. Use separate folders for concurrent runs.

## Manual smoke test

Open the HTML offline. Select Block move and check that the start of the highlighted function connects from line 5 to line 9. Switch languages. The same change should remain selected. Start a new JSON comparison with `{"limit":10}` on the left and `{"limit":20}` on the right. Expect one edit. Delete the closing brace on one side to see the text fallback. Restore it, download JSON and check that the two excerpts are 10 and 20.
