# Validation notes for 0.1.0

Local checks on 2026-12-27 used Windows 11 Pro 10.0.22631, Node.js 24.22.3 and isolated desktop browser sessions. No user profiles or live model services were used.

| Surface | Evidence |
| --- | --- |
| Shared engine | 8 tests including hard stops, exact boundaries, all seven rejection reasons, priority ties, pins, malformed input, snapshots, localization and 24 × 100 workloads |
| Node adapter | 5 tests including real child processes, CLI help and stdin, protocol initialization, discovery, split UTF-8 input, tool calls, malformed frames, size limits and recovery |
| Windows Chrome 158.0.8127.108 | Offline file workflow passed in the English and Simplified Chinese UI |
| Windows Edge 159.0.4402.78 | Same workflow passed. The preview is the unmodified first sample view |
| macOS, other browsers, Node 20, third-party assistant hosts | Not tested directly |

Use a fresh extraction. The engine, adapter and build use built-in Node modules.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

With Playwright already resolvable and desktop channels installed, run the commands below. The default HTML is the file in the project root when no arguments are supplied. To test a separate extracted adapter, set `LX_TEST_ENTRY` to the absolute path of its `main.cjs` before running the adapter tests.

```sh
node tests/browser.cjs "absolute-path-to-LXEffortLinnet.html" chrome
node tests/browser.cjs "absolute-path-to-LXEffortLinnet.html" msedge
```

The script uses headless browsers, synthetic data, blocked networking, language toggling and keyboard activation, reloads, disabled storage, blank and invalid fields, manual selection, rule preview, deletion, setup import and downloaded JSON checks. It checks page overflow at 960, 1280 and 1440 desktop pixels, CSS zoom 125% and 200%, and equivalent reduced layout widths. These are layout simulations. Physical display scaling and browser toolbar zoom were not measured.

For additional automated accessibility checks, set `LX_AXE` to an existing local axe-core script. No violations were reported on the English workspace, comparison drawer or Chinese workspace during the two Windows runs. These checks do not establish full accessibility compliance or screen-reader support. Set `LX_CAPTURE` to an existing empty test directory to save three screenshots. Tests are automated walkthroughs, with no claims about user success rates.
